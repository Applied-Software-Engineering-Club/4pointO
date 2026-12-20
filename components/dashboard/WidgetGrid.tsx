"use client";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, defaultDropAnimationSideEffects, type DropAnimation, PointerSensor, type PointerSensorProps, closestCenter, pointerWithin, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLocalPreference } from "./useLocalPreference";
import { WidgetToolbox } from "./WidgetToolbox";
import { Icon } from "./Icon";
import { prefersReducedMotion } from "../os/motion";
import { concealEvent } from "../os/privacy";
import { usePrivacy } from "../os/usePrivacy";
import { isStoredLayout, normalizeLayout, placeWidget, sizeLabels, sizes, starterLayouts, widgetCatalog, type Placement, type WidgetId, type WidgetSize, type WorkspaceView } from "./widgets";

export { widgetCatalog, type WidgetId } from "./widgets";

const columns = [0, 1, 2];
const holdDelay = 280;
/** Controls inside a card keep working while arranging; holding them never picks the card up. */
const holdIgnored = "button, input, textarea, select, label, [contenteditable], [data-drag-handle]";
const canHold = (target: EventTarget | null) => target instanceof Element && !target.closest(holdIgnored);
const isHandle = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest("[data-drag-handle]"));
const primaryPointerDown = PointerSensor.activators[0];
type ActivatorEvent = Parameters<typeof primaryPointerDown.handler>[0];
type ActivatorOptions = Parameters<typeof primaryPointerDown.handler>[1];
/**
 * One pointer sensor, two feels: grab handles pick a widget up as soon as it moves a few pixels;
 * while customizing, pressing and holding anywhere else on a widget picks it up, like a phone home
 * screen. (dnd-kit keeps one listener per event name, so this cannot be two separate sensors.)
 */
class WidgetPointerSensor extends PointerSensor {
  constructor(props: PointerSensorProps) {
    const activationConstraint = isHandle(props.event.target) ? { distance: 6 } : { delay: holdDelay, tolerance: 8 };
    super({ ...props, options: { ...props.options, activationConstraint } });
  }
  static activators = [{ eventName: "onPointerDown" as const, handler: (event: ActivatorEvent, options: ActivatorOptions) => (isHandle(event.nativeEvent.target) || canHold(event.nativeEvent.target)) && primaryPointerDown.handler(event, options) }];
}
const isColumn = (id: unknown) => String(id).startsWith("column-");
/** Prefer the widget under the pointer; fall back to its column, then to the nearest widget. */
const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  const widgets = within.filter((hit) => !isColumn(hit.id));
  return widgets.length ? widgets : within.length ? within : closestCenter(args);
};

/** Landing settles the lifted copy back to flat as it glides into the gap. */
const landing: DropAnimation = {
  duration: 280,
  easing: "cubic-bezier(.2, .9, .3, 1.05)",
  sideEffects: defaultDropAnimationSideEffects({ className: { dragOverlay: "widget-landing" }, styles: { active: { opacity: "0" } } }),
};

/**
 * What follows the pointer while a widget moves: a picture of the card, not a second copy of the
 * widget, so a running timer or a note being typed never exists twice. The card itself stays in
 * the list as the outlined gap where it will land.
 */
function Lifted({ id }: { id: WidgetId }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const source = document.getElementById(`widget-${id}`);
    if (!source || !host.current) return;
    const copy = source.cloneNode(true) as HTMLElement;
    // Typed text lives on the element, not in the markup.
    const fields = source.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
    copy.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea").forEach((field, index) => { field.value = fields[index]?.value ?? ""; });
    for (const node of [copy, ...copy.querySelectorAll("[id]")]) node.removeAttribute("id");
    copy.classList.remove("widget-placeholder", "widget-holding", "widget-selected");
    copy.classList.add("widget-lifted");
    copy.removeAttribute("style");
    host.current.replaceChildren(copy);
  }, [id]);
  return <div ref={host} className="widget-overlay" aria-hidden="true" inert />;
}

function Grip() {
  return <svg className="grip" viewBox="0 0 10 16" aria-hidden="true">{[3, 8, 13].flatMap((y) => [2.5, 7.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />))}</svg>;
}

/** Drag the corner down/right to grow, up/left to shrink. Arrow keys do the same. */
function ResizeHandle({ label, size, onSize }: { label: string; size: WidgetSize; onSize: (size: WidgetSize) => void }) {
  const origin = useRef<{ x: number; y: number; index: number } | null>(null);
  const step = (index: number) => sizes[Math.min(sizes.length - 1, Math.max(0, index))];
  function down(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    origin.current = { x: event.clientX, y: event.clientY, index: sizes.indexOf(size) };
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!origin.current) return;
    const next = step(origin.current.index + Math.round((event.clientX - origin.current.x + event.clientY - origin.current.y) / 90));
    if (next !== size) onSize(next);
  }
  function key(event: KeyboardEvent<HTMLButtonElement>) {
    const delta = ["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : ["ArrowUp", "ArrowLeft"].includes(event.key) ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    onSize(step(sizes.indexOf(size) + delta));
  }
  return <button type="button" className="resize-handle" aria-label={`Resize ${label}, currently ${sizeLabels[size]}. Arrow keys change the size.`} onPointerDown={down} onPointerMove={move} onPointerUp={() => { origin.current = null; }} onPointerCancel={() => { origin.current = null; }} onKeyDown={key}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14 6 6 14M14 10l-4 4" /></svg>
    <span className="resize-badge" aria-hidden="true">{sizeLabels[size]}</span>
  </button>;
}

function WidgetShell({ item, order, editing, selected, concealable, onSelect, onHide, onSize, children }: { item: Placement; order: number; editing: boolean; selected: boolean; concealable: boolean; onSelect: () => void; onHide: () => void; onSize: (size: WidgetSize) => void; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const label = widgetCatalog[item.id].label;
  const card = useRef<HTMLElement | null>(null);
  // A private card opens for a look, then closes on a click elsewhere, when the mouse leaves it,
  // when the tab is hidden, or when private widgets are hidden again from the header.
  const [peek, setPeek] = useState(false);
  const concealed = concealable && !peek;
  useEffect(() => {
    if (!peek) return;
    const close = () => setPeek(false);
    const away = (event: globalThis.PointerEvent) => { if (!card.current?.contains(event.target as Node)) close(); };
    const hidden = () => { if (document.hidden) close(); };
    window.addEventListener("pointerdown", away);
    window.addEventListener(concealEvent, close);
    document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener(concealEvent, close); document.removeEventListener("visibilitychange", hidden); };
  }, [peek]);
  const handle = { ...attributes, ...listeners, ref: setActivatorNodeRef, "aria-roledescription": "movable widget", "data-drag-handle": "" };
  const [holding, setHolding] = useState(false);
  const holdStart = useRef({ x: 0, y: 0 });
  // Visual press while the hold timer runs. dnd-kit owns the real activation; this only mirrors it.
  function holdDown(event: PointerEvent<HTMLElement>) {
    if (editing && event.isPrimary && event.button === 0 && canHold(event.target)) {
      holdStart.current = { x: event.clientX, y: event.clientY };
      setHolding(true);
      const release = () => setHolding(false);
      window.addEventListener("pointerup", release, { once: true });
      window.addEventListener("pointercancel", release, { once: true });
    }
    listeners?.onPointerDown?.(event);
  }
  function holdMove(event: PointerEvent<HTMLElement>) {
    if (holding && !isDragging && Math.hypot(event.clientX - holdStart.current.x, event.clientY - holdStart.current.y) > 8) setHolding(false);
  }
  // While arranging, a click picks the widget instead of following its links.
  function pick(event: MouseEvent<HTMLElement>) {
    if (!editing) return;
    onSelect();
    if ((event.target as HTMLElement).closest("a")) event.preventDefault();
  }
  return <section ref={(node) => { setNodeRef(node); card.current = node; }} id={`widget-${item.id}`} aria-label={label} tabIndex={-1} onClickCapture={pick}
    // Only the pointer listener goes on the card: keyboard drags stay on the handle, so typing in a note never moves it.
    onPointerDown={editing ? holdDown : undefined} onPointerMove={editing ? holdMove : undefined}
    onPointerLeave={(event) => { if (peek && event.pointerType === "mouse") setPeek(false); }}
    style={{ transform: CSS.Translate.toString(transform), transition, "--i": order } as CSSProperties}
    className={`dashboard-card card-${item.id} size-${item.size} ${editing ? "widget-editable" : ""} ${selected && editing ? "widget-selected" : ""} ${isDragging ? "widget-placeholder" : ""} ${holding && !isDragging ? "widget-holding" : ""} ${concealable && peek ? "is-peeked" : ""}`}>
    {editing
      ? <div className="widget-edit-bar">
        <button type="button" className="drag-handle" aria-label={`Move ${label}`} {...handle}><Grip /><span>{label}</span></button>
        <span className="size-chips" role="group" aria-label={`${label} size`}>{sizes.map((size) => <button type="button" key={size} aria-pressed={item.size === size} aria-label={sizeLabels[size]} title={sizeLabels[size]} onClick={() => onSize(size)}>{size[0].toUpperCase()}</button>)}</span>
        <button type="button" className="widget-hide" aria-label={`Hide ${label}`} onClick={onHide}>×</button>
      </div>
      : <button type="button" className="widget-grabber" aria-label={`Move ${label}`} title="Drag to move" {...handle}><Grip /></button>}
    <div className="widget-body" inert={concealed}>{children}</div>
    {concealed && (editing
      ? <div className="private-cover" aria-hidden="true"><Icon name="lock" /><strong>{label}</strong></div>
      : <button type="button" className="private-cover" aria-label={`Show ${label}`} onClick={() => setPeek(true)}><Icon name="lock" /><strong>{label}</strong><span>Show</span></button>)}
    {editing && <ResizeHandle label={label} size={item.size} onSize={onSize} />}
  </section>;
}

function WidgetColumn({ column, editing, ids, children }: { column: number; editing: boolean; ids: WidgetId[]; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column}` });
  return <SortableContext id={`stack-${column}`} items={ids} strategy={verticalListSortingStrategy}>
    <div ref={setNodeRef} className={`widget-column ${!ids.length ? "empty-column" : ""} ${isOver ? "column-drop-target" : ""}`}>{children}{editing && !ids.length && <p>Drop a widget here</p>}</div>
  </SortableContext>;
}

export function WidgetGrid({ namespace, view, editing, onDone, studyMode, content }: { namespace: string; view: WorkspaceView; editing: boolean; onDone: () => void; studyMode: boolean; content: Record<WidgetId, ReactNode> }) {
  const [stored, setStored] = useLocalPreference<Placement[]>(`${namespace}.layout.${view}.v3`, starterLayouts[view], isStoredLayout);
  const layout = useMemo(() => normalizeLayout(stored, view), [stored, view]);
  const [selected, setSelected] = useState<WidgetId>(() => layout.find((item) => item.visible)?.id ?? "next");
  const [activeId, setActiveId] = useState<WidgetId | null>(null);
  const [savedTick, setSavedTick] = useState(0);
  const { isConcealed } = usePrivacy();
  const [announcement, setAnnouncement] = useState("");
  const sensors = useSensors(
    useSensor(WidgetPointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const id = useId();
  const visible = layout.filter((item) => studyMode ? ["priorities", "assignments", "focus"].includes(item.id) : item.visible);

  function save(next: Placement[], message?: string) {
    setStored(next);
    setSavedTick((tick) => tick + 1);
    if (message) setAnnouncement(message);
  }
  function update(widget: WidgetId, patch: Partial<Placement>) {
    save(layout.map((item) => item.id === widget ? { ...item, ...patch } : item), patch.visible === false ? `${widgetCatalog[widget].label} removed. Layout saved.` : patch.visible ? `${widgetCatalog[widget].label} added. Layout saved.` : undefined);
  }
  function move(widget: WidgetId, column: number, beforeId: WidgetId | null) {
    save(placeWidget(layout, widget, column, beforeId).map((item) => item.id === widget ? { ...item, visible: true } : item), `${widgetCatalog[widget].label} moved. Layout saved.`);
  }
  function onDragStart({ active }: DragStartEvent) {
    setActiveId(active.id as WidgetId);
    setSelected(active.id as WidgetId);
    // A small tick on phones confirms the pickup, like a home-screen long press.
    navigator.vibrate?.(12);
  }
  // Crossing into another column moves the widget there right away, so its neighbours make room live.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || active.id === over.id) return;
    const moving = layout.find((item) => item.id === active.id);
    const column = isColumn(over.id) ? Number(String(over.id).split("-")[1]) : layout.find((item) => item.id === over.id)?.column;
    if (!moving || column === undefined || column === moving.column) return;
    setStored(placeWidget(layout, moving.id, column, isColumn(over.id) ? null : over.id as WidgetId));
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const from = layout.findIndex((item) => item.id === active.id);
    const to = over && !isColumn(over.id) ? layout.findIndex((item) => item.id === over.id) : -1;
    const next = to >= 0 && from !== to && layout[from].column === layout[to].column ? arrayMove(layout, from, to) : layout;
    save(next, `${widgetCatalog[active.id as WidgetId].label} moved. Layout saved on this device.`);
  }

  return <>
    {editing && <WidgetToolbox view={view} layout={layout} selected={selected} onSelect={setSelected} onUpdate={update} onMove={move} onReset={() => save(starterLayouts[view], "Starter layout restored.")} onDone={onDone} savedTick={savedTick} />}
    <DndContext id={id} sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <div className={`dashboard-grid ${editing ? "is-customizing" : ""} ${activeId ? "is-dragging" : ""}`}>
        {columns.map((column) => {
          const stack = visible.filter((item) => item.column === column);
          return <WidgetColumn column={column} editing={editing} key={column} ids={stack.map((item) => item.id)}>
            {stack.map((item, row) => <WidgetShell key={item.id} item={item} order={column + row * 3} editing={editing} selected={selected === item.id} concealable={isConcealed(item.id)} onSelect={() => setSelected(item.id)} onHide={() => update(item.id, { visible: false })} onSize={(size) => update(item.id, { size })}>{content[item.id]}</WidgetShell>)}
          </WidgetColumn>;
        })}
      </div>
      <DragOverlay dropAnimation={prefersReducedMotion() ? null : landing}>{activeId && <Lifted id={activeId} />}</DragOverlay>
    </DndContext>
    <p className="sr-only" role="status">{announcement}</p>
    {!visible.length && <div className="all-hidden"><h2>All widgets are hidden</h2><button className="button" onClick={() => save(starterLayouts[view])}>Restore widgets</button></div>}
  </>;
}
