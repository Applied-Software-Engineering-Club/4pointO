"use client";
import { useRef, type PointerEvent, type ReactNode } from "react";

type Gesture = { id: number; x: number; y: number; swiping: boolean };

/**
 * One assignment in a list. With a finger, right finishes it and left moves it to tomorrow; the
 * checkbox and the edit window do the same for everyone else. `leaving` rows are folding away.
 */
export function TaskRow({ id, leaving = false, fresh = false, className = "", doneLabel, onDone, onLater, children }: { id: string; leaving?: boolean; fresh?: boolean; className?: string; doneLabel: string; onDone: (row: Element) => void; onLater?: () => void; children: ReactNode }) {
  const gesture = useRef<Gesture | null>(null);
  const swiped = useRef(false);

  function down(event: PointerEvent<HTMLLIElement>) {
    swiped.current = false;
    if (event.pointerType === "mouse" || !event.isPrimary || event.currentTarget.closest(".widget-editable")) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, swiping: false };
  }
  function move(event: PointerEvent<HTMLLIElement>) {
    const active = gesture.current;
    const row = event.currentTarget;
    if (active?.id !== event.pointerId) return;
    const dx = event.clientX - active.x;
    if (!active.swiping) {
      if (Math.abs(event.clientY - active.y) > 10) { gesture.current = null; return; } // Scrolling, not swiping.
      if (Math.abs(dx) < 10) return;
      active.swiping = true;
      swiped.current = true;
      row.style.transition = "none";
      try { row.setPointerCapture(event.pointerId); } catch { /* Synthetic pointers can't be captured; moves still arrive. */ }
    }
    const works = dx > 0 || Boolean(onLater);
    const armed = works && Math.abs(dx) >= Math.min(96, row.offsetWidth * .3);
    row.style.translate = `${works ? dx : dx * .15}px 0`;
    if (works) row.dataset.swipe = dx > 0 ? "right" : "left"; else delete row.dataset.swipe;
    if (armed && !("armed" in row.dataset)) navigator.vibrate?.(10);
    row.toggleAttribute("data-armed", armed);
  }
  function end(event: PointerEvent<HTMLLIElement>) {
    const row = event.currentTarget;
    const active = gesture.current;
    if (active?.id !== event.pointerId) return;
    gesture.current = null;
    if (!active.swiping) return;
    const go = event.type === "pointerup" && row.hasAttribute("data-armed") ? row.dataset.swipe : undefined;
    row.style.transition = "";
    row.style.translate = "";
    row.removeAttribute("data-armed");
    delete row.dataset.swipe;
    if (go === "right") onDone(row.querySelector("input") ?? row);
    if (go === "left") onLater?.();
  }

  return <li data-row={id} data-done={doneLabel} className={`task-row ${fresh ? "is-fresh" : ""} ${className}`} inert={leaving} aria-hidden={leaving || undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    // Letting go after a swipe isn't a tap on what's under the finger.
    onClickCapture={(event) => { if (swiped.current) { swiped.current = false; event.preventDefault(); event.stopPropagation(); } }}>{children}</li>;
}
