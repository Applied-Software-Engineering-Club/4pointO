"use client";
import { useCallback, useEffect, useState, useSyncExternalStore, type PointerEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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

function greeting(hour: number) {
  return hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
}
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const noSubscribe = () => () => {};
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
export function Dashboard({ data, preview, sample = false, mode, hour }: { data: DashboardData; preview: boolean; sample?: boolean; mode?: OsAction; hour: number }) {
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
  const { content, shown, todayTasks, todayClasses, namespace } = useDashboardWidgets({ data, preview: preview || sample, space: preview ? "demo" : sample ? "sample" : "personal", studyMode, setStudyMode, empty, setEmpty });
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
  return <main id="main-content" className={`dashboard ${studyMode ? "is-studying" : ""} ${switched ? "is-settled" : ""}`} onPointerMove={spotlight}>
    {sample && <div className="sample-banner" role="note"><p><strong>This is a sample</strong><span aria-hidden="true"> · </span><span>Sign up to make it yours</span></p><button type="button" className="button dark" onClick={() => openAuth("sign-up")}>Sign up</button></div>}
    <div className="greeting-row"><div><h1 key={String(studyMode)}><RevealText text={shown.name ? `${greeting(hour)}, ${shown.name}` : greeting(hour)} />{!studyMode && view === "overview" && shown.name && <span className="greeting-detail"><RevealText text={`${todayClasses} ${todayClasses === 1 ? "class" : "classes"}, ${todayTasks} ${todayTasks === 1 ? "assignment" : "assignments"} today`} delay={3} /></span>}</h1></div>{!editing && <div className="greeting-actions"><button className="button" onClick={() => { setStudyMode(false); setEditing(true); }}><Icon name="sliders" />Customize</button></div>}</div>
    {data.notice && <p className="data-notice" role="status">{data.notice}</p>}
    {showSetup && <GetStarted actions={preview ? demoSetup : liveSetup} demo={preview} onImported={() => { if (!preview) router.refresh(); }} onClose={closeSetup} />}
    {studyMode && <p className="study-mode-status" role="status">Study mode is on <button className="text-button" onClick={() => setStudyMode(false)}>Turn off</button></p>}
    <WidgetGrid namespace={namespace} view={view} editing={editing} onDone={() => setEditing(false)} studyMode={studyMode} content={content} />
    <SyllabusDrop preview={preview} visitor={sample} namespace={namespace} today={data.date} />
    {preview && <div className="preview-footer"><span>Sample data · Changes stay on this device</span><button className="text-button" onClick={() => { setDemoSetupClosed(false); setEmpty(!empty); }}>{empty ? "Show sample data" : "Explore empty states"}</button></div>}
  </main>;
}
