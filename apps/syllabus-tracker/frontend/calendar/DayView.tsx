"use client";
import { format, parseISO } from "date-fns";
import { useRef, type CSSProperties, type PointerEvent } from "react";
import { dayOf, type Assignment } from "@/components/assignments/store";
import { DueItem } from "./DueItem";
import { useSlide } from "./useSlide";
import { clockTime, shiftDay, type Block } from "./week";

/** One day at a time, for narrow screens: the week across the top, then the day's list. The whole day swipes. */
export function DayView({ days, day, direction, blocks, due, now, fresh, freshDue, onDay, onOpen }: {
  days: string[]; day: string; direction: number; blocks: Block[]; due: Assignment[]; now: { day: string; minute: number };
  fresh: string | null; freshDue: string | null; onDay: (day: string) => void; onOpen: (block: Block) => void;
}) {
  const slide = useSlide<HTMLDivElement>(day, direction);
  const gesture = useRef<{ id: number; x: number; y: number; swiping: boolean } | null>(null);
  const swiped = useRef(false);
  const date = parseISO(day);
  const today = day === now.day;
  const items = due.filter((item) => dayOf(item.dueDate) === day);
  const planned = blocks.filter((block) => block.col === days.indexOf(day));
  // The line sits after everything that has already started.
  const passed = today ? planned.filter((block) => block.start <= now.minute).length : -1;
  const line = <li key="now" className="cal-now"><time>{clockTime(now.minute)}</time><span className="sr-only">Now</span></li>;

  function down(event: PointerEvent<HTMLDivElement>) {
    swiped.current = false;
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, swiping: false };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active?.id !== event.pointerId) return;
    const dx = event.clientX - active.x;
    if (!active.swiping) {
      if (Math.abs(event.clientY - active.y) > 10) { gesture.current = null; return; } // Scrolling, not swiping.
      if (Math.abs(dx) < 10) return;
      active.swiping = swiped.current = true;
      event.currentTarget.style.transition = "none";
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Synthetic pointers can't be captured; moves still arrive. */ }
    }
    event.currentTarget.style.translate = `${dx * .6}px 0`;
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active?.id !== event.pointerId) return;
    gesture.current = null;
    if (!active.swiping) return;
    const dx = event.clientX - active.x;
    event.currentTarget.style.transition = "";
    event.currentTarget.style.translate = "";
    if (event.type === "pointerup" && Math.abs(dx) > 60) onDay(shiftDay(day, dx < 0 ? 1 : -1));
  }

  return <div className="cal-single">
    <div className="week-days" role="group" aria-label="Choose a day">{days.map((item) => {
      const left = due.filter((task) => !task.completed && dayOf(task.dueDate) === item).length;
      return <button key={item} type="button" aria-pressed={item === day} aria-current={item === now.day ? "date" : undefined} onClick={() => onDay(item)}>
        <span aria-hidden="true">{format(parseISO(item), "EEEEE")}<b>{format(parseISO(item), "d")}</b></span>
        <span className="sr-only">{format(parseISO(item), "EEEE, MMMM d")}{left ? `, ${left} due` : ""}</span>
        {left > 0 && <i className="due-dot" aria-hidden="true" />}
      </button>;
    })}</div>
    <div className="cal-swipe" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      // Letting go after a swipe isn't a tap on what's under the finger.
      onClickCapture={(event) => { if (swiped.current) { swiped.current = false; event.preventDefault(); event.stopPropagation(); } }}>
      <div ref={slide}>
        <h3 aria-live="polite">{format(date, "EEEE, MMMM d")}</h3>
        {items.length > 0 && <><h4>Due</h4><ul className="cal-due-list" aria-label="Due">{items.map((item) => <DueItem key={item.id} item={item} fresh={freshDue === item.id} />)}</ul></>}
        {planned.length > 0 ? <ol className="cal-agenda" aria-label="Schedule">
          {planned.flatMap((block, index) => [
            ...(index === passed ? [line] : []),
            <li key={block.id}><time>{clockTime(block.start)}</time>
              <button type="button" aria-haspopup="dialog" className={`cal-block ${fresh === block.id ? "is-settling" : ""}`} style={{ "--event": block.color } as CSSProperties} onClick={() => onOpen(block)}>
                <strong>{block.title}</strong>{block.detail && <span>{block.detail}</span>}<small>until {clockTime(block.end)}</small>
              </button></li>,
          ])}
          {passed === planned.length && line}
        </ol> : <p className="cal-empty">{items.length ? "No classes or events." : "Nothing on this day."}</p>}
      </div>
    </div>
  </div>;
}
