"use client";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import type { DashboardData } from "./model";
import { Icon } from "./Icon";
import { WidgetGrid } from "./WidgetGrid";
import { useDashboardWidgets } from "./useDashboardWidgets";

export function Dashboard({ data, preview, view }: { data: DashboardData; preview: boolean; view: "overview" | "academic" | "personal" }) {
  const [editing, setEditing] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [studyMode, setStudyMode] = useState(false);
  const { content, shown, todayTasks, todayClasses, namespace } = useDashboardWidgets({ data, preview, studyMode, setStudyMode, empty, setEmpty });
  return <main id="main-content" className={`dashboard ${studyMode ? "is-studying" : ""}`}>
    <div className="greeting-row"><div><h1>{studyMode ? "A little space to focus." : view === "personal" ? "Make a little room for you." : view === "academic" ? "A clearer view of your semester." : shown.name ? `Good morning, ${shown.name}.` : "A little structure. A lot of possibility."}{!studyMode && view === "overview" && shown.name && <span className="greeting-detail"> {todayClasses} classes, {todayTasks} assignments today!</span>}</h1></div><div className="greeting-actions"><button className="button dark" aria-pressed={studyMode} onClick={() => setStudyMode(!studyMode)}><Icon name="timer" />{studyMode ? "Exit study mode" : "Study mode"}</button><button className="button" aria-pressed={editing} onClick={() => { setStudyMode(false); setEditing(!editing); }}><Icon name="sliders" />{editing ? "Done" : "Customize"}</button></div></div>
    {data.notice && <p className="data-notice" role="status">{data.notice}</p>}
    {studyMode && <p className="study-mode-status" role="status">Study mode is on · Just your timer and what’s next.</p>}
    <WidgetGrid namespace={namespace} view={view} editing={editing} onDone={() => setEditing(false)} studyMode={studyMode} content={content} />
    <div className="workspace-bottom"><span>{preview ? "Demo day" : "Today"} · {format(parseISO(data.date), "EEEE, MMMM d")}</span></div>
    {preview && <div className="preview-footer"><span>Sample workspace · Changes stay on this device</span><button className="text-button" onClick={() => setEmpty(!empty)}>{empty ? "Show sample data" : "Explore empty states"}</button></div>}
  </main>;
}
