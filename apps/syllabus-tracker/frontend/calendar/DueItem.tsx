"use client";
import { useDraggable } from "@dnd-kit/core";
import { assignmentStore, type Assignment } from "@/components/assignments/store";
import { tick } from "@/components/assignments/useAssignments";

/** What the desktop calls work without a class. */
const noClass = "Assignment";

function DueContent({ item }: { item: Assignment }) {
  return <>
    <input type="checkbox" aria-label={item.title} checked={item.completed} onChange={(event) => tick(item, !item.completed, event.currentTarget)} />
    <span className="due-copy">
      <button type="button" className="task-open" aria-haspopup="dialog" aria-label={`Edit ${item.title}`} onClick={() => assignmentStore.open(item)}><span className="task-title">{item.title}</span></button>
      {item.course !== noClass && <small>{item.course}</small>}
    </span>
  </>;
}
const look = (item: Assignment, more = "") => `due-item ${item.completed ? "task-complete" : ""} ${more}`;

/** Work due on a day: tick it, or open it to change it. */
export function DueItem({ item, fresh }: { item: Assignment; fresh: boolean }) {
  return <li className={look(item, fresh ? "is-fresh" : "")}><DueContent item={item} /></li>;
}
/** The same, and it can be dragged to another day. The edit window does that too, without dragging. */
export function DraggableDueItem({ item, fresh }: { item: Assignment; fresh: boolean }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: item.id, data: { item }, disabled: item.completed });
  return <li ref={setNodeRef} {...listeners} className={look(item, `${item.completed ? "" : "can-drag"} ${isDragging ? "is-dragging" : ""} ${fresh ? "is-fresh" : ""}`)}><DueContent item={item} /></li>;
}
/** What follows the pointer. */
export function DueGhost({ item }: { item: Assignment }) {
  return <div className="due-item is-ghost"><span className="due-box" /><span className="due-copy"><span className="task-title">{item.title}</span>{item.course !== noClass && <small>{item.course}</small>}</span></div>;
}
