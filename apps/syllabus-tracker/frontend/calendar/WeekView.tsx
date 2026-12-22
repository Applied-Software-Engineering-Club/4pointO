"use client";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDroppable, useSensor, useSensors, type CollisionDetection } from "@dnd-kit/core";
import { format, getDay, parse, parseISO, startOfWeek } from "date-fns";
import { enUS } from "date-fns/locale/en-US";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Calendar as BigCalendar, dateFnsLocalizer, type EventProps, type SlotInfo } from "react-big-calendar";
import withDragAndDrop, { type EventInteractionArgs } from "react-big-calendar/lib/addons/dragAndDrop";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";
import { assignmentStore, dayOf, type Assignment } from "@/components/assignments/store";
import { prefersReducedMotion } from "@/components/os/motion";
import type { ScheduleEventInput } from "../../backend/schedule/scheduleEvent";
import { DraggableDueItem, DueGhost } from "./DueItem";
import { calendarStore } from "./store";
import { useSlide } from "./useSlide";
import { hoursFor, type Block } from "./week";

type Timed = { id: string; title: string; start: Date; end: Date; block: Block };
const Grid = withDragAndDrop<Timed>(BigCalendar);
const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }), getDay, locales: { "en-US": enUS } });
const hourHeight = 52;
const first = 8 * 60;
const last = 21 * 60;
const step = 15;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const snap = (minutes: number) => Math.round(minutes / step) * step;
const asDate = (value: Date | string) => (value instanceof Date ? value : new Date(value));

function at(day: string, minutes: number) {
  const date = parseISO(day);
  date.setHours(0, minutes, 0, 0);
  return date;
}
/** What was drawn or dropped on the grid, as an event keeps it. Events run from 8 AM to 9 PM. */
function rangeOf(from: Date, to: Date) {
  const start = clamp(snap(from.getHours() * 60 + from.getMinutes()), first, last - step);
  const sameDay = from.toDateString() === to.toDateString();
  const end = clamp(sameDay ? snap(to.getHours() * 60 + to.getMinutes()) : last, start + step, last);
  return { day: from.getDay(), start, end };
}
function BlockLabel({ event: { block } }: EventProps<Timed>) {
  return <><strong>{block.title}</strong>{block.detail && <span>{block.detail}</span>}</>;
}
const isMovable = (event: Timed) => event.block.kind === "event";
const wholeDay = () => false;

/** Whichever day the pointer is over, however far down the week it is. */
const byColumn: CollisionDetection = ({ droppableContainers, droppableRects, pointerCoordinates }) => {
  if (!pointerCoordinates) return [];
  return droppableContainers.filter(({ id }) => {
    const rect = droppableRects.get(id);
    return rect && pointerCoordinates.x >= rect.left && pointerCoordinates.x < rect.right;
  }).map(({ id }) => ({ id }));
};
function DueDay({ day, today, children }: { day: string; today: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: day });
  const date = parseISO(day);
  return <div ref={setNodeRef} className={`cal-day ${today ? "is-today" : ""} ${isOver ? "is-over" : ""}`}>
    <h3 aria-current={today ? "date" : undefined}><span className="sr-only">{format(date, "EEEE, MMMM d")}</span><span aria-hidden="true">{format(date, "EEE")} <b>{format(date, "d")}</b></span></h3>
    {children}
  </div>;
}

/** The laptop's week: due work above each day, and the hours below. */
export function WeekView({ days, direction, blocks, due, now, fresh, freshDue, onOpen, onAdd }: {
  days: string[]; direction: number; blocks: Block[]; due: Assignment[]; now: { day: string; minute: number };
  fresh: string | null; freshDue: string | null; onOpen: (block: Block) => void; onAdd: (range: Pick<ScheduleEventInput, "day" | "start" | "end">) => void;
}) {
  const [dragged, setDragged] = useState<Assignment | null>(null);
  const slide = useSlide<HTMLDivElement>(days[0], direction);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));
  const { from, to } = hoursFor(blocks);
  const events = useMemo(() => blocks.map((block): Timed => ({ id: block.id, title: `${block.title} ${block.detail}`.trim(), block, start: at(days[block.col], block.start), end: at(days[block.col], block.end) })), [blocks, days]);

  function drop({ event, start, end }: EventInteractionArgs<Timed>, label: string) {
    if (event.block.kind === "event") calendarStore.change({ ...event.block.event, ...rangeOf(asDate(start), asDate(end)) }, label);
  }
  function pick(slot: SlotInfo) {
    const start = asDate(slot.start);
    // A click means an hour; dragging says how long.
    onAdd(rangeOf(start, slot.action === "click" ? new Date(start.getTime() + 3_600_000) : asDate(slot.end)));
  }
  return <div className="cal-week">
    <div ref={slide}>
      <DndContext id="calendar-due" sensors={sensors} collisionDetection={byColumn} onDragStart={({ active }) => setDragged((active.data.current?.item as Assignment) ?? null)} onDragCancel={() => setDragged(null)}
        onDragEnd={({ over }) => {
          setDragged(null);
          if (dragged && over && dayOf(dragged.dueDate) !== over.id) assignmentStore.move(dragged, String(over.id), `Moved to ${format(parseISO(String(over.id)), "EEE, MMM d")}`);
        }}>
        <div className="cal-days">
          <span className="cal-due-label" aria-hidden="true">Due</span>
          {days.map((day) => {
            const items = due.filter((item) => dayOf(item.dueDate) === day);
            return <DueDay key={day} day={day} today={day === now.day}>{items.length > 0 && <ul aria-label={`Due ${format(parseISO(day), "EEEE, MMMM d")}`}>{items.map((item) => <DraggableDueItem key={item.id} item={item} fresh={freshDue === item.id} />)}</ul>}</DueDay>;
          })}
        </div>
        <DragOverlay dropAnimation={prefersReducedMotion() ? null : undefined}>{dragged && <DueGhost item={dragged} />}</DragOverlay>
      </DndContext>
      <Grid
        className="weekly-schedule" localizer={localizer} culture="en-US" events={events} date={parseISO(days[0])} view="week" views={["week"]} toolbar={false} drilldownView={null}
        selectable="ignoreEvents" resizable draggableAccessor={isMovable} resizableAccessor={isMovable} step={step} timeslots={4} dayLayoutAlgorithm="no-overlap"
        min={at(days[0], from)} max={at(days[0], to === 24 * 60 ? to - 1 : to)} getNow={() => at(now.day, now.minute)}
        allDayAccessor={wholeDay} allDayMaxRows={0} style={{ height: (to - from) / 60 * hourHeight }} formats={{ timeGutterFormat: "h a" }} components={{ event: BlockLabel }}
        eventPropGetter={({ block }) => ({ className: `is-${block.kind} ${fresh === block.id ? "is-settling" : ""}`, style: { "--event": block.color } as CSSProperties })}
        onNavigate={() => undefined} onView={() => undefined} onSelectSlot={pick} onSelectEvent={({ block }) => onOpen(block)}
        onKeyPressEvent={({ block }, event) => { const { key } = event as unknown as KeyboardEvent; if (key === "Enter" || key === " ") { event.preventDefault(); onOpen(block); } }}
        onEventDrop={(change) => drop(change, "Moved")} onEventResize={(change) => drop(change, "Saved")}
      />
    </div>
  </div>;
}
