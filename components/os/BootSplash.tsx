"use client";
import { useEffect, useRef } from "react";
import { BrandMark } from "../Brand";
import { bootKey } from "./boot";

/**
 * A once-per-session welcome. The animation is pure CSS, so it also finishes and gets out of the
 * way without JavaScript; this component only remembers the visit and lets people skip it.
 */
export function BootSplash() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { sessionStorage.setItem(bootKey, "1"); } catch { /* Private mode: the splash simply plays again. */ }
    const skip = () => root.current?.classList.add("is-skipped");
    window.addEventListener("keydown", skip, { once: true });
    return () => window.removeEventListener("keydown", skip);
  }, []);
  return <div ref={root} className="boot-splash" aria-hidden="true" onPointerDown={(event) => event.currentTarget.classList.add("is-skipped")}>
    <div className="boot-stage">
      <BrandMark className="boot-mark" />
      <span className="boot-word">4pointO</span>
    </div>
    <p className="boot-tagline">Your space. Your pace.</p>
    <span className="boot-progress"><i /></span>
  </div>;
}
