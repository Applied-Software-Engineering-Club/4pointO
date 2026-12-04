"use client";
import { useEffect, useRef, useState, type AnimationEvent } from "react";
import { BrandMark } from "../Brand";
import { bootKey } from "./boot";

/**
 * A once-per-session welcome. The animation is pure CSS, so it also finishes and gets out of the
 * way without JavaScript; this component only remembers the visit and lets people skip it.
 */
export function BootSplash() {
  const root = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    try { sessionStorage.setItem(bootKey, "1"); } catch { /* Private mode: the splash simply plays again. */ }
    const skip = () => root.current?.classList.add("is-skipped");
    window.addEventListener("keydown", skip, { once: true });
    return () => window.removeEventListener("keydown", skip);
  }, []);
  // After it fades out, and the desktop's cards have risen in behind it, it leaves the page, so
  // cards added later rise in without waiting for it.
  const finish = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && event.animationName === "boot-out") window.setTimeout(() => setDone(true), 1500);
  };
  if (done) return null;
  return <div ref={root} className="boot-splash" aria-hidden="true" onAnimationEnd={finish} onPointerDown={(event) => event.currentTarget.classList.add("is-skipped")}>
    <div className="boot-stage">
      <BrandMark className="boot-mark" />
      <span className="boot-word">4pointO</span>
    </div>
    <span className="boot-progress"><i /></span>
  </div>;
}
