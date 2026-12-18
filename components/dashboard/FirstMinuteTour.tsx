"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import { BrandMark } from "../Brand";
import { switchWorkspace, type Workspace } from "../os/workspace";
import { tourSteps, widgetShown, type TourStep } from "../os/tour";
import { openAuth, type AuthMode } from "../os/auth";

/** `targets` are tried in order; `fallbackBody` is the copy for when only a later one is on screen. */
type Stop = { view: Workspace | null; editing: boolean | null; targets: string[]; heading: string; body: string; fallbackBody?: string; next: string };
export type TourEnd = "done" | "dismissed" | "left";

function stopFor(step: TourStep, professorShown: boolean, guest: boolean): Stop {
  switch (step) {
    case "welcome": if (guest) return { view: null, editing: null, targets: [], heading: "Welcome to 4pointO", body: "Your SJSU classes, grades, professors and study time, all on one desktop. Sign in to pick up where you left off, or look around first and I’ll show you how it works.", next: "Continue as guest" };
      return { view: null, editing: null, targets: [], heading: "Welcome to 4pointO", body: "Want a quick look around? I’ll show you where to bring in your classes and grades, find a professor, and start a study session.", next: "Show me around" };
    case "classes": return { view: "overview", editing: false, targets: ['[data-tour="dock-courses"]'], heading: "Bring in your classes", body: "Open Courses to connect your Canvas calendar or add a syllabus, or drop a syllabus PDF anywhere on the desktop.", next: "Next" };
    case "grades": return { view: "overview", editing: false, targets: ['[data-tour="dock-grades"]'], heading: "Bring in your grades", body: "Open Grades to add this semester’s grades from a Canvas screenshot, or past ones from your transcript.", next: "Next" };
    case "professor": return professorShown
      ? { view: "overview", editing: false, targets: ['[data-tour="professor-search"]'], heading: "Find a professor", body: "Looking for a professor? Start by typing their name here.", next: "Next" }
      : { view: "overview", editing: false, targets: ['[data-tour="dock-professors"]'], heading: "Find a professor", body: "Looking for a professor? Open Profs and type their name.", next: "Next" };
    case "personal": return { view: "overview", editing: false, targets: ['[data-tour="workspace-personal"]'], heading: "Move between areas", body: "Open Personal when you want your notes or the focus timer. Academic has your grades, finals and degree.", next: "Open Personal" };
    case "focus": return { view: "personal", editing: false, targets: ["#widget-focus"], heading: "Start a study session", body: "Start a study timer here. Your notes are in Personal too.", next: "Open Customize" };
    case "customize": return { view: "personal", editing: true, targets: ['[data-tour="layout-preview"]', ".widget-toolbox"], heading: "Make it yours", body: "This preview shows how your widgets fit when you change their size or the number of columns.", fallbackBody: "Turn widgets on or off here, and pick one to change its size or column.", next: guest ? "Finish" : "Back to Overview" };
  }
}

type Box = { top: number; left: number; width: number; height: number };
const sameBox = (a: Box | null, b: Box | null) => a === b || Boolean(a && b && ["top", "left", "width", "height"].every((key) => Math.abs(a[key as keyof Box] - b[key as keyof Box]) < 0.5));
const phoneWidth = "(max-width: 560px)";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the callout sits beside its target on a wider screen: below, above, then beside it. It keeps clear of the sticky header. */
function place(box: Box, callout: HTMLElement, ceiling: number): CSSProperties {
  const gap = 14, margin = 16, width = callout.offsetWidth, height = callout.offsetHeight;
  const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)));
  const bottom = box.top + box.height, right = box.left + box.width;
  if (bottom + gap + height <= window.innerHeight - margin) return { top: bottom + gap, left: clamp(box.left, margin, window.innerWidth - width - margin) };
  if (box.top - gap - height >= ceiling) return { top: box.top - gap - height, left: clamp(box.left, margin, window.innerWidth - width - margin) };
  const top = clamp(box.top, ceiling, window.innerHeight - height - margin);
  if (right + gap + width <= window.innerWidth - margin) return { top, left: right + gap };
  if (box.left - gap - width >= margin) return { top, left: box.left - gap - width };
  return { top: window.innerHeight - height - margin, left: window.innerWidth - width - margin };
}

/** The band of the screen a target can sit in: below the sticky header, and clear of a phone's docked callout. */
function freeArea(target: Element, callout: HTMLElement, phone: boolean, up: boolean) {
  // The header is sticky, and on a phone it slides back in whenever the page scrolls up, so its room is always kept.
  const header = target.closest(".workspace-header") ? null : document.querySelector<HTMLElement>(".workspace-header");
  let top = (header?.offsetHeight ?? 0) + 12;
  let bottom = window.innerHeight - 16;
  if (phone && up) top = Math.max(top, callout.offsetHeight + 36);
  else if (phone) bottom = window.innerHeight - callout.offsetHeight - 30;
  return { top, bottom };
}

/** How far to scroll so the target (and on a wider screen, its callout) is in view; 0 when it already is. */
function scrollFor(target: Element, rect: Box, area: { top: number; bottom: number }, callout: HTMLElement, phone: boolean) {
  if (target.closest(".os-dock-layer")) return 0;
  if (target.closest(".workspace-header")) return -window.scrollY;
  const room = phone ? 0 : callout.offsetHeight + 14;
  const inView = rect.top >= area.top && rect.top + rect.height <= area.bottom;
  const calloutFits = phone || rect.top + rect.height + room <= area.bottom || rect.top - room >= area.top;
  if (inView && (calloutFits || rect.height + room > area.bottom - area.top)) return 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(window.scrollY + rect.top - area.top, max)) - window.scrollY;
}

/** Leaves focus somewhere useful: the element asked for, or the desktop's greeting. */
function focusAfter(element: HTMLElement | null) {
  element?.focus();
  if (element && document.activeElement === element) return;
  const heading = document.querySelector<HTMLElement>("#main-content h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

/**
 * A short, optional walk through the real desktop: the professor search, the Personal tab, the
 * Focus timer and Customize's layout preview. It moves the desktop with the same handlers the
 * tabs and the Customize button use, never adds a widget, and leaves the timer, notes, layout and
 * wallpaper as they were.
 *
 * For a `guest` (a visitor who hasn't signed in) the welcome asks first: sign in, sign up, or look
 * around as a guest. Finishing the walk-through then offers the sign-up sheet.
 */
export function FirstMinuteTour({ namespace, view, editing, customize, guest = false, from = 0, onStart, onClose }: {
  namespace: string; view: Workspace; editing: boolean; guest?: boolean;
  /** 1 skips the welcome, for someone who already asked to be shown around. */
  from?: number;
  customize: (on: boolean) => void; onStart: () => void; onClose: (end: TourEnd) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const callout = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  // What's shown on this device decides the stops, read once when the tour opens.
  const [{ steps, professorShown }] = useState(() => {
    const read = (key: string) => { try { return window.localStorage.getItem(key); } catch { return null; } };
    return {
      steps: tourSteps(widgetShown(read(`${namespace}.layout.personal.v3`), "personal", "focus")),
      professorShown: widgetShown(read(`${namespace}.layout.overview.v3`), "overview", "professor"),
    };
  });
  const [index, setIndex] = useState(from);
  const [box, setBox] = useState<Box | null>(null);
  const [fallback, setFallback] = useState(false);
  // On a phone the callout docks at the bottom, or at the top when it points at the dock.
  const [up, setUp] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});
  const [open, setOpen] = useState(false);
  // The ring and callout glide only between stops; after that they stay right on the target.
  const [gliding, setGliding] = useState(false);
  const step = steps[index];
  const stop = stopFor(step, professorShown, guest);
  // The view and Customize state each stop expects. Anything else means the student moved on.
  const expected = useRef({ view, editing });
  const settling = useRef(false);
  const ended = useRef(false);

  function end(reason: TourEnd, focus: HTMLElement | null = null) {
    if (ended.current) return;
    ended.current = true;
    dialog.current?.close();
    focusAfter(focus);
    onClose(reason);
  }

  function go(next: number) {
    const target = stopFor(steps[next], professorShown, guest);
    expected.current = { view: target.view ?? expected.current.view, editing: target.editing ?? expected.current.editing };
    settling.current = true;
    setGliding(true);
    if (index === 0 && next === 1) onStart();
    if (target.editing !== null && target.editing !== editing) flushSync(() => customize(target.editing!));
    if (target.view && target.view !== view) switchWorkspace(target.view);
    setIndex(next);
  }

  function finish() {
    expected.current = { view: "overview", editing: false };
    settling.current = true;
    if (editing) flushSync(() => customize(false));
    switchWorkspace("overview");
    if (guest) { window.scrollTo({ top: 0, behavior: "instant" }); end("done"); openAuth("sign-up"); return; }
    const search = professorShown ? document.getElementById("professor-widget-search") : null;
    search?.scrollIntoView({ block: "center", behavior: "instant" });
    end("done", search);
  }

  function account(mode: AuthMode) {
    end("dismissed");
    openAuth(mode);
  }

  // Shown as soon as the desktop is there: while the launch screen fades out, once no other sheet is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const splash = document.querySelector(".boot-splash");
      const style = splash && splash.getClientRects().length > 0 ? getComputedStyle(splash) : null;
      const busy = (style && style.visibility !== "hidden" && Number(style.opacity) > 0.6) || document.querySelector("dialog[open]:not(.tour)");
      if (busy || !dialog.current) return;
      window.clearInterval(timer);
      if (!dialog.current.open) dialog.current.showModal();
      setOpen(true);
    }, 80);
    return () => window.clearInterval(timer);
  }, []);

  // Leaving the desktop, or switching the view or Customize by hand, ends the tour where it is.
  useEffect(() => {
    if (pathname !== "/") { end("left"); return; }
    const matches = view === expected.current.view && editing === expected.current.editing;
    if (matches) settling.current = false;
    else if (!settling.current) end("left");
  });

  // Each step: wait for the target to stop moving (a view sliding in, Customize opening), scroll it
  // into view once, and glide the ring and callout straight to where it will land. After that they
  // follow the target every frame, through scrolling and resizing.
  useEffect(() => {
    if (!open) return;
    const phone = window.matchMedia(phoneWidth).matches;
    const dockStop = stop.targets.some((selector) => selector.includes('data-tour="dock-'));
    let frame = 0, phase: "settling" | "scrolling" | "following" = "settling", still = 0, last = NaN, goal = 0, waited = 0, glide = 0;
    const show = (rect: Box, target: Element) => {
      const area = freeArea(target, callout.current!, phone, phone && dockStop);
      // Outline only the part of a tall target that's on screen, so the ring's edges stay visible.
      const top = Math.max(rect.top, area.top - 6), bottom = Math.min(rect.top + rect.height, area.bottom + 6);
      const next = bottom - top > 48 && !target.closest(".workspace-header, .os-dock-layer") ? { ...rect, top, height: bottom - top } : rect;
      setBox((current) => sameBox(current, next) ? current : next);
      const spot = phone ? {} : place(rect, callout.current!, area.top);
      setPosition((current) => current.top === spot.top && current.left === spot.left ? current : spot);
    };
    const tick = () => {
      setUp(phone && dockStop);
      if (!stop.targets.length) { setBox(null); setPosition({}); setGliding(false); return; }
      frame = requestAnimationFrame(tick);
      const found = stop.targets.map((selector) => document.querySelector(selector)).findIndex((element) => element && element.getClientRects().length > 0);
      const target = found >= 0 ? document.querySelector(stop.targets[found])! : null;
      if (!target || !callout.current) return;
      setFallback(found > 0);
      const { top, left, width, height } = target.getBoundingClientRect();
      const rect = { top, left, width, height };
      if (phase === "settling") {
        still = Math.abs(top - last) < 0.5 ? still + 1 : 0;
        last = top;
        if (still < 3) return;
        const area = freeArea(target, callout.current, phone, phone && dockStop);
        const delta = scrollFor(target, rect, area, callout.current, phone);
        // The ring heads for where the target will be once the page has scrolled. The header stays
        // put while the page scrolls, though on a phone it slides back in if it had tucked away.
        const header = target.closest(".workspace-header");
        show({ ...rect, top: header ? rect.top - Math.min(0, header.getBoundingClientRect().top) : rect.top - delta }, target);
        goal = window.scrollY + delta;
        if (Math.abs(delta) < 1) { phase = "following"; return; }
        window.scrollTo({ top: goal, behavior: reducedMotion() ? "instant" : "smooth" });
        phase = "scrolling"; last = window.scrollY; waited = 0;
        return;
      }
      if (phase === "scrolling") {
        waited = Math.abs(window.scrollY - last) < 0.5 ? waited + 1 : 0;
        last = window.scrollY;
        // Some browsers drop a smooth scroll; if the page stops short, finish it in one go.
        if (Math.abs(window.scrollY - goal) < 1 || waited > 8) {
          if (Math.abs(window.scrollY - goal) >= 1) window.scrollTo({ top: goal, behavior: "instant" });
          phase = "following";
        }
        return;
      }
      if (!glide) glide = window.setTimeout(() => setGliding(false), 420);
      show(rect, target);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(glide); };
  }, [open, index]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each step's heading takes focus as it arrives, so it's read out with its place in the tour.
  useEffect(() => { if (open) dialog.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }); }, [open, index]);

  const total = steps.length - 1;
  const ring = box && { top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 };
  return <dialog ref={dialog} className={`tour ${gliding ? "is-gliding" : ""}`} aria-labelledby="tour-title" aria-describedby="tour-progress tour-body"
    onCancel={(event) => { event.preventDefault(); end("dismissed"); }}>
    {ring ? <div className="tour-ring" style={ring} aria-hidden="true" /> : <div className="tour-dim" aria-hidden="true" />}
    <div ref={callout} className={`tour-callout ${box ? "is-placed" : ""} ${stop.targets.length ? "is-pointing" : ""} ${up ? "is-up" : ""} ${guest && index === 0 ? "is-welcome" : ""}`} style={position}>
      <span className="tour-guide" aria-hidden="true"><BrandMark /></span>
      <div className="tour-copy" key={step}>
        <p id="tour-progress" className={index ? "tour-progress" : "sr-only"}>{index ? `Step ${index} of ${total}` : "Tour invitation"}</p>
        <h2 id="tour-title" tabIndex={-1}>{stop.heading}</h2>
        <p id="tour-body">{fallback && stop.fallbackBody ? stop.fallbackBody : stop.body}</p>
        <div className="tour-actions">
          {guest && index === 0 ? <>
            <button type="button" className="text-button" onClick={() => account("sign-in")}>Sign in</button>
            <button type="button" className="button" onClick={() => go(1)}>{stop.next}</button>
            <button type="button" className="button dark" onClick={() => account("sign-up")}>Sign up</button>
          </> : <>
            {index > 0 && <button type="button" className="text-button" onClick={() => go(index - 1)}>Back</button>}
            <button type="button" className="text-button" onClick={() => end("dismissed")}>Skip tour</button>
            <button type="button" className="button dark" onClick={() => index === steps.length - 1 ? finish() : go(index + 1)}>{stop.next}</button>
          </>}
        </div>
      </div>
    </div>
  </dialog>;
}
