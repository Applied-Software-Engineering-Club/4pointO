"use client";
import { useCallback, useEffect, useState, useSyncExternalStore, type PointerEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { DashboardData } from "./model";
import { Icon } from "./Icon";
import { WidgetGrid } from "./WidgetGrid";
import { useDashboardWidgets } from "./useDashboardWidgets";
import { RevealText } from "../os/motion";
import { SyllabusDrop } from "../os/SyllabusDrop";
import { asView, workspaceEvent } from "../os/workspace";
import { useOsActionListener } from "../os/useOsAction";
import type { OsAction } from "../os/apps";
import { syncCanvasIfStale } from "@/apps/syllabus-tracker/backend/canvas/actions";
import { readCanvasCourses, setUpFromCanvas } from "@/apps/syllabus-tracker/backend/canvas/setup";
import { setClassTimes } from "@/apps/syllabus-tracker/backend/courses/setClassTimes";
import { readDemoCanvasCourses, setDemoClassTimes, setUpDemoCanvas } from "@/utils/demo/canvas";
import { GetStarted } from "./GetStarted";
import { useLocalPreference } from "./useLocalPreference";
import { openAuth } from "../os/auth";
import { FirstMinuteTour } from "./FirstMinuteTour";
import { dailyBrief } from "./brief";
import { gradingKey, isGradingStore, type GradingStore } from "./finals";
import { weeksAhead } from "./weeks";
import { WeeksAhead } from "./WeeksAhead";
import { isTourState, tourEvent, tourKey, tourReplayKey, type TourState } from "../os/tour";

function greeting(hour: number) {
  return hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
}
/** Minutes after midnight on campus: from the server at load, then kept current. The demo's clock stands still. */
function useCampusMinute(initial: number, frozen: boolean) {
  const [minute, setMinute] = useState(initial);
  useEffect(() => {
    if (frozen) return;
    const started = Date.now();
    const timer = window.setInterval(() => setMinute(Math.min(1439, initial + Math.floor((Date.now() - started) / 60000))), 30000);
    return () => window.clearInterval(timer);
  }, [initial, frozen]);
  return minute;
}
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isTourPreference = (value: unknown): value is TourState | "none" => value === "none" || isTourState(value);
const noSubscribe = () => () => {};
const noGrading: GradingStore = {};
/** A visitor's welcome shows once per visit (this tab's session), not once per device. */
const visitorWelcomeKey = "4pointo.welcomed";
function readVisitorWelcomed() { try { return sessionStorage.getItem(visitorWelcomeKey) === "1"; } catch { return false; } }
function markVisitorWelcomed() { try { sessionStorage.setItem(visitorWelcomeKey, "1"); } catch { /* Shows again next load. */ } }
const liveSetup = { readCourses: readCanvasCourses, setUp: setUpFromCanvas, saveTimes: setClassTimes };
const demoSetup = { readCourses: readDemoCanvasCourses, setUp: setUpDemoCanvas, saveTimes: setDemoClassTimes };

/** Colored widgets catch a soft light under the pointer, like glass on a desk. */
function spotlight(event: PointerEvent<HTMLElement>) {
  const card = (event.target as HTMLElement).closest<HTMLElement>(".dashboard-card");
  if (!card || event.pointerType !== "mouse") return;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${event.clientX - box.left}px`);
  card.style.setProperty("--my", `${event.clientY - box.top}px`);
}

/**
 * The desktop. `sample` is a visitor who hasn't signed in: they see the sample student, with a
 * way to sign up, and like the local demo (`preview`) nothing they change leaves the device.
 */
export function Dashboard({ data, preview, sample = false, mode, minute: loadedMinute }: { data: DashboardData; preview: boolean; sample?: boolean; mode?: OsAction; minute: number }) {
  const minute = useCampusMinute(loadedMinute, preview);
  const hour = Math.floor(minute / 60);
  // The tabs switch workspaces in the browser (see WorkspaceNav): no trip to the server, no
  // remount. The URL keeps back/forward and reloads in step.
  const urlView = asView(useSearchParams().get("view"));
  const [view, setView] = useState(urlView);
  const [lastUrlView, setLastUrlView] = useState(urlView);
  // Cards rise in on first load only; after a switch, new cards are simply there.
  const [switched, setSwitched] = useState(false);
  if (urlView !== lastUrlView) { setLastUrlView(urlView); setView(urlView); setSwitched(true); }
  useEffect(() => {
    const onSwitch = (event: Event) => { setView(asView((event as CustomEvent<string>).detail)); setSwitched(true); };
    window.addEventListener(workspaceEvent, onSwitch);
    return () => window.removeEventListener(workspaceEvent, onSwitch);
  }, []);
  // A connected Canvas feed is checked quietly on load (at most every few hours); new assignments show up after.
  const router = useRouter();
  useEffect(() => {
    if (preview || !data.signedIn) return;
    syncCanvasIfStale().then((changed) => { if (changed) router.refresh(); }).catch(() => {});
  }, [preview, data.signedIn, router]);
  const [editing, setEditing] = useState(mode === "customize");
  const [empty, setEmpty] = useState(false);
  const [studyMode, setStudyMode] = useState(mode === "study");
  // ?mode= is a one-time launch instruction from the dock; drop it so a refresh starts fresh.
  useEffect(() => {
    if (!mode) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("mode");
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [mode]);
  useOsActionListener(useCallback((action: OsAction) => {
    if (action === "study") { setEditing(false); setStudyMode((value) => !value); }
    else { setStudyMode(false); setEditing((value) => !value); }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []));
  const { content, shown, assignments, todayClasses, namespace } = useDashboardWidgets({ data, minute, preview: preview || sample, space: preview ? "demo" : sample ? "sample" : "personal", studyMode, setStudyMode, empty, setEmpty });
  // Setup shows on a new account's first visits until it's finished or skipped. In the demo, the
  // empty desktop is a new account, so it shows there too. It waits for the page to load, which
  // knows whether this device already put it away.
  const loaded = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [setupClosed, setSetupClosed] = useLocalPreference(`${namespace}.setup-closed`, false, isBoolean);
  const [inSetup, setInSetup] = useState(Boolean(data.firstRun));
  const [demoSetupClosed, setDemoSetupClosed] = useState(false);
  const showSetup = loaded && !studyMode && (preview ? empty && !demoSetupClosed : inSetup && !setupClosed);
  function closeSetup() {
    if (preview) { setDemoSetupClosed(true); setEmpty(false); return; }
    setInSetup(false);
    setSetupClosed(true);
  }
  // The first-minute tour. A new account (the demo's empty desktop stands in for one) is offered it
  // once, on Overview, after setup; everyone can replay it from the account menu. It's remembered
  // per account on this device. A visitor who hasn't signed in is welcomed every time they open
  // the app (once per visit): sign in, sign up, or look around as a guest with the tour.
  const pathname = usePathname();
  const tourUser = preview ? "demo" : data.signedIn ? data.userId : sample ? "visitor" : undefined;
  const [tourState, setTourState] = useLocalPreference<TourState | "none">(tourKey(tourUser ?? "visitor"), "none", isTourPreference);
  const newAccount = preview ? empty : Boolean(data.firstRun);
  const visitorWelcomed = useSyncExternalStore(noSubscribe, readVisitorWelcomed, () => true);
  const [welcomedNow, setWelcomedNow] = useState(false);
  useEffect(() => { if (loaded && tourUser && newAccount && tourState === "none") setTourState("eligible"); }, [loaded, tourUser, newAccount, tourState, setTourState]);
  const [tourRun, setTourRun] = useState<number | null>(null);
  useEffect(() => {
    if (!tourUser || pathname !== "/") return;
    const replay = () => {
      let asked = false;
      try { asked = sessionStorage.getItem(tourReplayKey) === "1"; sessionStorage.removeItem(tourReplayKey); } catch { /* Nothing to replay. */ }
      if (asked) setTourRun(Date.now());
    };
    replay();
    window.addEventListener(tourEvent, replay);
    return () => window.removeEventListener(tourEvent, replay);
  }, [tourUser, pathname]);
  const inviting = Boolean(tourUser) && (sample ? !visitorWelcomed && !welcomedNow : tourState === "eligible") && loaded && !mode && !showSetup && !studyMode && !editing && view === "overview" && pathname === "/";
  // The day in a sentence or two, and the weeks ahead, on Overview only.
  const [grading] = useLocalPreference(gradingKey, noGrading, isGradingStore);
  const briefing = !studyMode && view === "overview" && (Boolean(shown.name) || shown.courses.length > 0 || assignments.length > 0);
  const brief = briefing ? dailyBrief({ assignments, courses: shown.courses, grading, today: data.date, minute, classesToday: todayClasses }) : "";
  const weeks = briefing ? weeksAhead(assignments, data.date) : [];
  const customize = useCallback((on: boolean) => { if (on) { setStudyMode(false); setEditing(true); } else setEditing(false); }, []);
  return <main id="main-content" className={`dashboard ${studyMode ? "is-studying" : ""} ${switched ? "is-settled" : ""}`} onPointerMove={spotlight}>
    {sample && <div className="sample-banner" role="note"><p><strong>This is a sample</strong><span aria-hidden="true"> · </span><span>Sign up to make it yours</span></p><button type="button" className="button dark" onClick={() => openAuth("sign-up")}>Sign up</button></div>}
    <div className="greeting-row"><div className="greeting-copy"><h1 key={String(studyMode)}><RevealText text={shown.name ? `${greeting(hour)}, ${shown.name}` : greeting(hour)} /></h1>{brief && <p className="daily-brief"><RevealText text={brief} delay={3} /></p>}</div>{weeks.length > 0 && <WeeksAhead weeks={weeks} />}{!editing && <div className="greeting-actions"><button className="button" onClick={() => { setStudyMode(false); setEditing(true); }}><Icon name="sliders" />Customize</button></div>}</div>
    {data.notice && <p className="data-notice" role="status">{data.notice}</p>}
    {showSetup && <GetStarted actions={preview ? demoSetup : liveSetup} demo={preview} onImported={() => { if (!preview) router.refresh(); }} onClose={closeSetup} />}
    {studyMode && <p className="study-mode-status" role="status">Study mode is on <button className="text-button" onClick={() => setStudyMode(false)}>Turn off</button></p>}
    <WidgetGrid namespace={namespace} view={view} editing={editing} onDone={() => setEditing(false)} studyMode={studyMode} content={content} />
    <SyllabusDrop preview={preview} visitor={sample} namespace={namespace} today={data.date} />
    {tourUser && (tourRun !== null || inviting) && <FirstMinuteTour key={`${tourUser}-${tourRun ?? 0}`} namespace={namespace} view={view} editing={editing} customize={customize} guest={sample}
      onStart={() => setTourRun((run) => run ?? 0)} onClose={() => { setTourRun(null); if (sample) { markVisitorWelcomed(); setWelcomedNow(true); } else setTourState("done"); }} />}
    {preview && <div className="preview-footer"><span>Sample data · Changes stay on this device</span><button className="text-button" onClick={() => { setDemoSetupClosed(false); setEmpty(!empty); }}>{empty ? "Show sample data" : "Explore empty states"}</button></div>}
  </main>;
}
