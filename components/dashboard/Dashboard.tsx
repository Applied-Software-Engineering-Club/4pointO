"use client";
import { useCallback, useEffect, useState, type PointerEvent } from "react";
import { format, parseISO } from "date-fns";
import type { DashboardData } from "./model";
import { Icon } from "./Icon";
import { WidgetGrid } from "./WidgetGrid";
import { useDashboardWidgets } from "./useDashboardWidgets";
import { RevealText } from "../os/motion";
import { SyllabusDrop } from "../os/SyllabusDrop";
import { useOsActionListener } from "../os/useOsAction";
import type { OsAction } from "../os/apps";

function greeting(hour: number) {
  return hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
}
/** Colored widgets catch a soft light under the pointer, like glass on a desk. */
function spotlight(event: PointerEvent<HTMLElement>) {
  const card = (event.target as HTMLElement).closest<HTMLElement>(".dashboard-card");
  if (!card || event.pointerType !== "mouse") return;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${event.clientX - box.left}px`);
  card.style.setProperty("--my", `${event.clientY - box.top}px`);
}

export function Dashboard({ data, preview, view, mode, hour }: { data: DashboardData; preview: boolean; view: "overview" | "academic" | "personal"; mode?: OsAction; hour: number }) {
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
  const { content, shown, todayTasks, todayClasses, namespace } = useDashboardWidgets({ data, preview, studyMode, setStudyMode, empty, setEmpty });
  return <main id="main-content" className={`dashboard ${studyMode ? "is-studying" : ""}`} onPointerMove={spotlight}>
    <div className="greeting-row"><div><h1 key={`${studyMode}-${view}`}><RevealText text={studyMode ? "A little space to focus." : view === "personal" ? "Make a little room for you." : view === "academic" ? "A clearer view of your semester." : shown.name ? `${greeting(hour)}, ${shown.name}.` : "A little structure. A lot of possibility."} />{!studyMode && view === "overview" && shown.name && <span className="greeting-detail"> <RevealText text={`${todayClasses} ${todayClasses === 1 ? "class" : "classes"}, ${todayTasks} ${todayTasks === 1 ? "assignment" : "assignments"} today!`} delay={3} /></span>}</h1></div><div className="greeting-actions"><button className="button dark" aria-pressed={studyMode} onClick={() => setStudyMode(!studyMode)}><Icon name="timer" />{studyMode ? "Exit study mode" : "Study mode"}</button><button className="button" aria-pressed={editing} onClick={() => { setStudyMode(false); setEditing(!editing); }}><Icon name="sliders" />{editing ? "Done" : "Customize"}</button></div></div>
    {data.notice && <p className="data-notice" role="status">{data.notice}</p>}
    {studyMode && <p className="study-mode-status" role="status">Study mode is on · Just your timer and what’s next.</p>}
    <WidgetGrid namespace={namespace} view={view} editing={editing} onDone={() => setEditing(false)} studyMode={studyMode} content={content} />
    <div className="workspace-bottom"><span>{preview ? "Demo day" : "Today"} · {format(parseISO(data.date), "EEEE, MMMM d")}</span></div>
    <SyllabusDrop preview={preview} namespace={namespace} today={data.date} />
    {preview && <div className="preview-footer"><span>Sample workspace · Changes stay on this device</span><button className="text-button" onClick={() => setEmpty(!empty)}>{empty ? "Show sample data" : "Explore empty states"}</button></div>}
  </main>;
}
