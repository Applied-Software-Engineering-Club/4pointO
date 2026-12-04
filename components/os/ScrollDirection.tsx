"use client";
import { useEffect } from "react";

/**
 * Marks <html data-scroll="down|up"> so the phone header can step aside while reading and come
 * back on the first scroll up. A little slack keeps it from flickering on small movements.
 */
export function ScrollDirection() {
  useEffect(() => {
    const root = document.documentElement;
    let direction: "up" | "down" = "up";
    let anchor = window.scrollY;
    let frame = 0;
    function update() {
      const y = window.scrollY;
      if (y < 80) { direction = "up"; anchor = y; }
      else if (direction === "up") {
        if (y > anchor + 24) { direction = "down"; anchor = y; } else if (y < anchor) anchor = y;
      } else if (y < anchor - 24) { direction = "up"; anchor = y; } else if (y > anchor) anchor = y;
      if (root.dataset.scroll !== direction) root.dataset.scroll = direction;
    }
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); delete root.dataset.scroll; };
  }, []);
  return null;
}
