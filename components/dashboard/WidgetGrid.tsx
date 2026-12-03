"use client";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, useDroppable, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, sortableKeyboardCoordinates, rectSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLocalPreference } from "./useLocalPreference";
export const widgetCatalog = { next: "Upcoming class", gpa: "Grades & GPA", degree: "Degree progress", assignments: "Assignments", calendar: "Calendar", notes: "Personal notes", courses: "Semester courses", focus: "Focus timer" } as const;
export type WidgetId = keyof typeof widgetCatalog;
type Placement = { id: WidgetId; column: number; size: "regular" | "expanded"; visible: boolean };
const defaults: Record<string, WidgetId[][]> = { overview: [["next", "gpa", "degree"], ["assignments", "calendar"], ["notes", "courses", "focus"]], academic: [["next", "degree"], ["assignments", "calendar"], ["gpa", "courses"]], personal: [["notes"], ["calendar"], ["focus"]] };
const layouts = Object.fromEntries(Object.entries(defaults).map(([view, columns]) => [view, [...columns.flatMap((ids, column) => ids.map((id) => ({ id, column, size: "regular" as const, visible: true }))), ...Object.keys(widgetCatalog).filter((id) => !columns.flat().includes(id as WidgetId)).map((id) => ({ id: id as WidgetId, column: 0, size: "regular" as const, visible: false }))]]));
function isLayout(value: unknown): value is Placement[] { return Array.isArray(value) && value.length === 8 && new Set(value.map((item) => item?.id)).size === 8 && value.every((item) => item && item.id in widgetCatalog && Number.isInteger(item.column) && item.column >= 0 && item.column <= 2 && ["regular", "expanded"].includes(item.size) && typeof item.visible === "boolean"); }
function WidgetShell({ item, order, editing, children, onHide, onResize }: { item: Placement; order: number; editing: boolean; children: ReactNode; onHide: () => void; onResize: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !editing });
  return <section ref={setNodeRef} id={`widget-${item.id}`} aria-label={widgetCatalog[item.id]} tabIndex={-1} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined, "--i": order } as CSSProperties} className={`dashboard-card card-${item.id} size-${item.size} ${editing ? "widget-editable" : ""} ${isDragging ? "widget-dragging" : ""}`}>
    {editing && <div className="widget-edit-bar"><button className="drag-handle" aria-label={`Move ${widgetCatalog[item.id]}`} {...attributes} {...listeners}>⠿ <span>{widgetCatalog[item.id]}</span></button><button aria-label={`Resize ${widgetCatalog[item.id]}`} onClick={onResize}>{item.size === "expanded" ? "Compact" : "Expand"}</button><button aria-label={`Hide ${widgetCatalog[item.id]}`} onClick={onHide}>×</button></div>}{children}</section>;
}
function WidgetColumn({ column, editing, children, empty }: { column: number; editing: boolean; children: ReactNode; empty: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column}`, disabled: !editing || !empty });
  return <div ref={setNodeRef} className={`widget-column ${editing && empty ? "empty-column" : ""} ${isOver ? "column-drop-target" : ""}`}>{children}{editing && empty && <p>Drop a widget here</p>}</div>;
}
export function WidgetGrid({ namespace, view, editing, onDone, studyMode, content }: { namespace: string; view: string; editing: boolean; onDone: () => void; studyMode: boolean; content: Record<WidgetId, ReactNode> }) {
  const [layout, setLayout] = useLocalPreference<Placement[]>(`${namespace}.layout.${view}.v2`, layouts[view], isLayout);
  const [announcement, setAnnouncement] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 7 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const id = useId();
  const visible = layout.filter((item) => studyMode ? ["assignments", "focus"].includes(item.id) : item.visible);
  function update(id: WidgetId, patch: Partial<Placement>) { setLayout(layout.map((item) => item.id === id ? { ...item, ...patch } : item)); }
  function onDragEnd({ active, over }: DragEndEvent) { if (!over || active.id === over.id) return; const from = layout.findIndex((item) => item.id === active.id); if (String(over.id).startsWith("column-")) { update(active.id as WidgetId, { column: Number(String(over.id).split("-")[1]) }); } else { const to = layout.findIndex((item) => item.id === over.id); const next = arrayMove(layout, from, to); setLayout(next.map((item) => item.id === active.id ? { ...item, column: layout[to].column } : item)); } setAnnouncement(`${widgetCatalog[active.id as WidgetId]} moved. Layout saved on this device.`); }
  return <>{editing && <aside className="customize-controls" aria-label="Customize workspace"><div><strong>Your space. Your way.</strong><p>Drag a handle to rearrange. Use Space and arrow keys with a keyboard.</p></div><div className="widget-picker">{layout.map((item) => <button key={item.id} aria-pressed={item.visible} onClick={() => update(item.id, { visible: !item.visible })}>{item.visible ? "✓" : "+"} {widgetCatalog[item.id]}</button>)}</div><div className="customize-actions"><button className="text-button" onClick={() => setLayout(layouts[view])}>Restore layout</button><button className="button dark" onClick={onDone}>Done · saved locally</button></div></aside>}
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={visible.map((item) => item.id)} strategy={rectSortingStrategy}><div className={`dashboard-grid ${editing ? "is-customizing" : ""}`}>
      {[0, 1, 2].map((column) => <WidgetColumn column={column} editing={editing} key={column} empty={!visible.some((item) => item.column === column)}>{visible.filter((item) => item.column === column).map((item) => <WidgetShell key={item.id} item={item} order={column + visible.filter((other) => other.column === column).indexOf(item) * 3} editing={editing} onHide={() => update(item.id, { visible: false })} onResize={() => update(item.id, { size: item.size === "regular" ? "expanded" : "regular" })}>{content[item.id]}</WidgetShell>)}</WidgetColumn>)}
    </div></SortableContext></DndContext><p className="sr-only" role="status">{announcement}</p>{!visible.length && <div className="all-hidden"><h2>A little more breathing room.</h2><button className="button" onClick={() => setLayout(layouts[view])}>Restore widgets</button></div>}</>;
}
