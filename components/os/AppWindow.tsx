"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ViewTransition, createContext, useContext, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AppTile, appById, type AppId } from "./apps";

/** Opening an app as a page zooms it up from the dock; closing it settles back into the desktop. */
export const windowMotion = {
  enter: { "app-open": "window-open", "app-close": "desktop-return", default: "none" },
  exit: { "app-open": "desktop-leave", "app-close": "window-close", default: "none" },
} as const;

/** Set by the @floating slot: the app is being shown over the desktop rather than as its own page. */
const FloatingContext = createContext(false);
export function FloatingSlot({ children }: { children: ReactNode }) {
  return <FloatingContext value={true}>{children}</FloatingContext>;
}

export function AppWindow({ app, children, chrome = true }: { app: AppId; children: ReactNode; chrome?: boolean }) {
  const floating = useContext(FloatingContext);
  if (floating) return <FloatingWindow app={app}>{children}</FloatingWindow>;
  const meta = appById(app);
  return <ViewTransition enter={windowMotion.enter} exit={windowMotion.exit} default="none">
    <div className={`app-window ${chrome ? "" : "app-window-bare"}`} data-app={app}>
      {chrome && <div className="app-window-bar">
        <Link href="/" className="window-close" transitionTypes={["app-close"]} aria-label="Close and return to your desktop"><span aria-hidden="true">←</span> Desktop</Link>
        <span className="window-title"><AppTile id={app} className="window-tile" /><strong>{meta.label}</strong></span>
      </div>}
      <div className="app-window-body">{children}</div>
    </div>
  </ViewTransition>;
}

type Rect = { x: number; y: number; w: number; h: number };
const top = 76;
const dock = 104;
const minW = 420;
const minH = 300;
const frameKey = (app: AppId) => `4pointo.window.${app}`;

function bounds() {
  return { width: window.innerWidth, height: window.innerHeight - dock };
}
function clamp(rect: Rect): Rect {
  const { width, height } = bounds();
  const w = Math.max(minW, Math.min(rect.w, width - 16));
  const h = Math.max(minH, Math.min(rect.h, height - top - 8));
  // The title bar always stays reachable, even if most of the window is pushed off screen.
  return { w, h, x: Math.min(Math.max(rect.x, 140 - w), width - 140), y: Math.min(Math.max(rect.y, top), height - 48) };
}
function initialRect(app: AppId): Rect {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(frameKey(app)) ?? "null");
    if (saved && typeof saved === "object" && ["x", "y", "w", "h"].every((key) => typeof (saved as Record<string, unknown>)[key] === "number")) return clamp(saved as Rect);
  } catch { /* Fall through to the default frame. */ }
  const { width, height } = bounds();
  const w = Math.min(1180, width - 96);
  const h = Math.min(820, height - top - 20);
  return clamp({ w, h, x: (width - w) / 2, y: top + Math.max(0, (height - top - h) / 2) });
}

type Gesture = { kind: "move" | "e" | "s" | "se" | "w" | "sw" | "sheet"; startX: number; startY: number; from: Rect; pull?: number };
/** On a phone a window is a sheet: it fills the screen and swipes down to close. */
const isPhone = () => window.matchMedia("(max-width: 760px)").matches;

/** An app shown in a window over the desktop: drag it by the title bar, resize it from any lower edge. */
function FloatingWindow({ app, children }: { app: AppId; children: ReactNode }) {
  const router = useRouter();
  const meta = appById(app);
  const root = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [rect, setRect] = useState(() => initialRect(app));
  const [maximized, setMaximized] = useState(false);
  const [leaving, setLeaving] = useState<"close" | "minimize" | null>(null);

  useEffect(() => { root.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const fit = () => setRect((current) => clamp(current));
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  function leave(kind: "close" | "minimize") {
    if (leaving) return;
    // Minimizing folds the window into its icon in the dock.
    const icon = kind === "minimize" ? document.querySelector(`.os-dock a[href="${meta.href}"] .app-tile`)?.getBoundingClientRect() : undefined;
    const box = root.current?.getBoundingClientRect();
    if (icon && box) {
      root.current!.style.setProperty("--to-x", `${icon.left + icon.width / 2 - (box.left + box.width / 2)}px`);
      root.current!.style.setProperty("--to-y", `${icon.top + icon.height / 2 - (box.top + box.height / 2)}px`);
    }
    setLeaving(kind);
    // Let the window fold away before the desktop takes the URL back.
    window.setTimeout(() => router.back(), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : kind === "minimize" ? 320 : 200);
  }
  function start(event: ReactPointerEvent<HTMLElement>) {
    let kind = event.currentTarget.dataset.gesture as Gesture["kind"];
    if (kind === "move" && (event.target as Element).closest("button, a")) return;
    if (kind === "move" && isPhone()) { kind = "sheet"; root.current?.classList.remove("is-settling"); }
    else if (event.button !== 0 || maximized) return;
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Synthetic pointers can't be captured; moves still arrive. */ }
    gesture.current = { kind, startX: event.clientX, startY: event.clientY, from: rect };
  }
  function move(event: ReactPointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (active.kind === "sheet") {
      active.pull = Math.max(0, dy);
      root.current?.style.setProperty("--sheet-y", `${active.pull}px`);
      return;
    }
    const { x, y, w, h } = active.from;
    const next = active.kind === "move" ? { x: x + dx, y: y + dy, w, h }
      : { x: active.kind.includes("w") ? x + Math.min(dx, w - minW) : x, y, w: active.kind.includes("e") ? w + dx : active.kind.includes("w") ? w - dx : w, h: active.kind.includes("s") ? h + dy : h };
    setRect(clamp(next));
  }
  function end() {
    const active = gesture.current;
    if (!active) return;
    gesture.current = null;
    if (active.kind === "sheet") {
      // A real pull closes it; a nudge springs back.
      if ((active.pull ?? 0) > 110) return leave("close");
      root.current?.classList.add("is-settling");
      root.current?.style.removeProperty("--sheet-y");
      return;
    }
    try { window.localStorage.setItem(frameKey(app), JSON.stringify(rect)); } catch { /* Position just isn't remembered. */ }
  }

  const frame = { "--win-x": `${rect.x}px`, "--win-y": `${rect.y}px`, "--win-w": `${rect.w}px`, "--win-h": `${rect.h}px` } as CSSProperties;
  return <section ref={root} tabIndex={-1} role="dialog" aria-modal="false" aria-labelledby={`window-${app}-title`} data-app={app}
    className={`floating-window ${maximized ? "is-maximized" : ""} ${leaving ? `is-${leaving === "close" ? "closing" : "minimizing"}` : ""}`} style={frame}
    onKeyDown={(event) => { if (event.key === "Escape" && event.target === event.currentTarget) leave("close"); }}>
    <header className="floating-bar" data-gesture="move" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onDoubleClick={(event) => { if (!(event.target as Element).closest("button, a")) setMaximized(!maximized); }}>
      <span className="floating-title" id={`window-${app}-title`}><AppTile id={app} className="window-tile" /><strong>{meta.label}</strong></span>
      <span className="window-controls">
        <button type="button" className="window-control" aria-label={`Open ${meta.label} as a full page`} title="Open as a full page" onClick={() => window.location.assign(window.location.pathname + window.location.search)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
        </button>
        <button type="button" className="window-control" aria-label={`Minimize ${meta.label} to the dock`} title="Minimize" onClick={() => leave("minimize")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15h12" /></svg>
        </button>
        <button type="button" className="window-control" aria-label={maximized ? `Restore ${meta.label}` : `Maximize ${meta.label}`} title={maximized ? "Restore" : "Maximize"} aria-pressed={maximized} onClick={() => setMaximized(!maximized)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{maximized ? <><rect x="5" y="9" width="10" height="10" rx="2.5" /><path d="M9 5h7.5A2.5 2.5 0 0 1 19 7.5V15" /></> : <rect x="5" y="5" width="14" height="14" rx="3" />}</svg>
        </button>
        <button type="button" className="window-control is-close" aria-label={`Close ${meta.label}`} title="Close" onClick={() => leave("close")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>
        </button>
      </span>
      <button type="button" className="sheet-done" onClick={() => leave("close")}>Done</button>
    </header>
    <div className="floating-body">{children}</div>
    {!maximized && <>
      <span className="resize-edge edge-e" aria-hidden="true" data-gesture="e" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      <span className="resize-edge edge-w" aria-hidden="true" data-gesture="w" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      <span className="resize-edge edge-s" aria-hidden="true" data-gesture="s" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      <span className="resize-edge edge-se" aria-hidden="true" data-gesture="se" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      <span className="resize-edge edge-sw" aria-hidden="true" data-gesture="sw" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
    </>}
  </section>;
}
