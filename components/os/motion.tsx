"use client";
import { Fragment, useEffect, useState, type CSSProperties } from "react";

export function prefersReducedMotion() {
  return typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Counts a metric up from zero when it first appears, and again whenever the value changes. */
export function useCountUp(target: number | null, duration = 1100) {
  // Server and reduced-motion renders show the final value; the effect only drives frames.
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    if (target === null || prefersReducedMotion()) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const linear = Math.min(1, (now - start) / duration);
      // Ease out expo: quick to show movement, slow to land, so the final digits are readable.
      setProgress(linear === 1 ? 1 : 1 - 2 ** (-10 * linear));
      if (linear < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return target === null ? null : target * progress;
}

/** Splits a sentence into words that rise in one after another. Screen readers get the plain text. */
export function RevealText({ text, delay = 0, className = "" }: { text: string; delay?: number; className?: string }) {
  return <span className={`reveal-text ${className}`}>
    <span className="sr-only">{text}</span>
    {/* The space stays outside each inline-block word, where it cannot be trimmed away. */}
    {text.split(" ").map((word, index) => <Fragment key={`${word}-${index}`}>{index > 0 && " "}<span aria-hidden="true" className="reveal-word" style={{ "--i": index + delay } as CSSProperties}>{word}</span></Fragment>)}
  </span>;
}

const confettiColors = ["#259CF4", "#35AF73", "#FFBF3F", "#FF851F", "#FF6158", "#C94387"];

/** A small burst of the six interface colors from an element, for finishing something. */
export function celebrate(origin: Element, { pieces = 18, spread = 1 } = {}) {
  if (prefersReducedMotion()) return;
  const box = origin.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  const animations = Array.from({ length: pieces }, (_, index) => {
    const piece = document.createElement("i");
    piece.style.background = confettiColors[index % confettiColors.length];
    piece.style.left = `${box.left + box.width / 2}px`;
    piece.style.top = `${box.top + box.height / 2}px`;
    if (index % 3 === 0) piece.style.borderRadius = "50%";
    layer.append(piece);
    const angle = (index / pieces) * Math.PI * 2 + Math.random() * 0.5;
    const distance = (40 + Math.random() * 60) * spread;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - 30 * spread;
    return piece.animate([
      { transform: "translate(-50%, -50%) scale(0) rotate(0deg)", opacity: 1 },
      { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(1) rotate(${180 + Math.random() * 360}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + 70}px)) scale(.6) rotate(${360 + Math.random() * 360}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" });
  });
  void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => layer.remove());
}
