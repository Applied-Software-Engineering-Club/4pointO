"use client";
import { useEffect, useRef, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { BrandMark } from "../Brand";

const greetedKey = "4pointo.locked";
const minute = 60_000;

function subscribeMinute(callback: () => void) {
  const id = window.setInterval(callback, 5_000);
  return () => window.clearInterval(id);
}
const currentMinute = () => Math.floor(Date.now() / minute);

/** Slides the lock screen up and away, then closes it. */
export function unlock(dialog: HTMLDialogElement | null) {
  if (!dialog?.open || dialog.classList.contains("is-unlocking")) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return dialog.close();
  dialog.classList.add("is-unlocking");
  window.setTimeout(() => { dialog.close(); dialog.classList.remove("is-unlocking"); }, 460);
}

/**
 * A full-screen lock screen over the blurred desktop: the time, the date, and whatever unlocks it.
 * With `greet`, it shows itself once per tab session, right after the boot splash. `greet` can be a
 * check, asked on load, for screens that greet only some visitors.
 */
export function LockScreen({ dialogRef, title, dismissLabel, greet = false, children }: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  dismissLabel?: string;
  greet?: boolean | (() => boolean);
  children: ReactNode;
}) {
  // The server renders no time, so hydration never disagrees with the visitor's clock.
  const stamp = useSyncExternalStore(subscribeMinute, currentMinute, () => 0);
  const now = stamp ? new Date(stamp * minute) : null;
  const swipe = useRef<{ y: number; id: number } | null>(null);

  // Drag the screen up from anywhere outside the sign-in card to unlock, like a phone.
  function swipeStart(event: ReactPointerEvent<HTMLDialogElement>) {
    if (event.button !== 0 || (event.target as Element).closest(".lock-panel, button, a, input")) return;
    swipe.current = { y: event.clientY, id: event.pointerId };
    event.currentTarget.classList.add("is-dragging");
  }
  function swipeMove(event: ReactPointerEvent<HTMLDialogElement>) {
    if (swipe.current?.id !== event.pointerId) return;
    event.currentTarget.style.setProperty("--lift", `${Math.min(0, event.clientY - swipe.current.y)}px`);
  }
  function swipeEnd(event: ReactPointerEvent<HTMLDialogElement>) {
    if (swipe.current?.id !== event.pointerId) return;
    const lifted = event.clientY - swipe.current.y < -110;
    swipe.current = null;
    const dialog = event.currentTarget;
    dialog.classList.remove("is-dragging");
    dialog.style.removeProperty("--lift");
    if (lifted) unlock(dialog);
  }

  useEffect(() => {
    if (!greet || (typeof greet === "function" && !greet())) return;
    try { if (sessionStorage.getItem(greetedKey)) return; } catch { return; }
    const splash = !document.documentElement.dataset.booted;
    const timer = window.setTimeout(() => {
      // Remembered only once it has really shown, so a cancelled timer doesn't skip it.
      try { sessionStorage.setItem(greetedKey, "1"); } catch { /* Shows again next load. */ }
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
    }, splash ? 2100 : 250);
    return () => window.clearTimeout(timer);
  }, [greet, dialogRef]);

  return <dialog ref={dialogRef} className="lock-screen" aria-labelledby="lock-title" onCancel={(event) => { event.preventDefault(); unlock(event.currentTarget); }}
    onPointerDown={swipeStart} onPointerMove={swipeMove} onPointerUp={swipeEnd} onPointerCancel={swipeEnd}>
    <div className="lock-time" aria-hidden="true">
      <span className="lock-date">{now?.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span>
      <span className="lock-clock">{now?.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/, "")}</span>
    </div>
    <div className="lock-panel">
      <span className="lock-avatar"><BrandMark /></span>
      <h2 id="lock-title" className="lock-title">{title}</h2>
      {children}
    </div>
    {dismissLabel && <button type="button" className="lock-dismiss" onClick={() => unlock(dialogRef.current)}>{dismissLabel}<span aria-hidden="true">↑</span></button>}
  </dialog>;
}
