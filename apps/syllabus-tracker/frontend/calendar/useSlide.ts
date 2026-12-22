"use client";
import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/components/os/motion";

/** Slides an element in from the way you're heading each time `on` changes. */
export function useSlide<T extends HTMLElement>(on: string, direction: number) {
  const ref = useRef<T>(null);
  const shown = useRef(on);
  useLayoutEffect(() => {
    if (shown.current === on) return;
    shown.current = on;
    if (!direction || prefersReducedMotion()) return;
    ref.current?.animate([{ opacity: 0, transform: `translateX(${direction * 32}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }, [on, direction]);
  return ref;
}
