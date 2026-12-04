"use client";
import { useEffect } from "react";

const ease = 0.14;
const lineHeight = 40;

/** True when something under the pointer (a panel, list or dialog) can still scroll that way itself. */
function scrollsInside(start: EventTarget | null, deltaY: number) {
  for (let node = start instanceof Element ? start : null; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (!/(auto|scroll|overlay)/.test(overflowY) || node.scrollHeight <= node.clientHeight) continue;
    if (deltaY < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1) return true;
  }
  return false;
}

/**
 * Eases mouse-wheel scrolling of the page toward where the wheel points, so the desktop glides
 * instead of jumping in steps. Keyboard, inner scroll areas and reduced motion stay native.
 */
export function SmoothScroll() {
  useEffect(() => {
    // Touch never sends wheel events, so phones keep their native momentum scrolling.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let target = window.scrollY;
    let last = target;
    let frame = 0;
    const max = () => document.documentElement.scrollHeight - window.innerHeight;
    const stop = () => { cancelAnimationFrame(frame); frame = 0; target = last = window.scrollY; };

    const step = () => {
      // Something else moved the page (a navigation, a link, the keyboard): let it win.
      if (Math.abs(window.scrollY - last) > 2) return stop();
      const next = last + (target - last) * ease;
      last = Math.abs(target - next) < 0.5 ? target : next;
      window.scrollTo({ top: last, behavior: "instant" });
      frame = last === target ? 0 : requestAnimationFrame(step);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      // With an app window or a dialog open, the page underneath stays put: the wheel only
      // scrolls inside what's open, and stops at its ends instead of moving the desktop.
      if (document.querySelector(".floating-window, dialog:modal")) {
        if (!scrollsInside(event.target, event.deltaY)) event.preventDefault();
        return;
      }
      if (scrollsInside(event.target, event.deltaY)) return;
      event.preventDefault();
      if (!frame) target = last = window.scrollY;
      const delta = event.deltaY * (event.deltaMode === 1 ? lineHeight : event.deltaMode === 2 ? window.innerHeight : 1);
      target = Math.max(0, Math.min(max(), target + delta));
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onScroll = () => { if (!frame) target = last = window.scrollY; };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return null;
}
