"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { updateTodoItem } from "@/apps/syllabus-tracker/backend/todo/updateTodoItem";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { emptyDashboard, type DashboardData } from "./model";
import { Icon } from "./Icon";
import { FocusTimer } from "./FocusTimer";
import { useLocalPreference } from "./useLocalPreference";
import { celebrate, useCountUp } from "../os/motion";
import { searchProfessors } from "@/apps/course-reviews/backend/searchProfessors";
import { searchDemoProfessors } from "@/utils/demo/professors";
import { ProfessorWidget, professorHref } from "./ProfessorWidget";
import { FinalsWidget } from "./FinalsWidget";
import { demoFinalWeights } from "@/utils/demo/fixtures";
import type { WidgetId } from "./WidgetGrid";
import { importedKey, isAssignments } from "../os/SyllabusDrop";
import { publishNotices } from "../os/notices";
import { buildNotices, dueStatus, isExam } from "./deadlines";
import { pickNext } from "./priorities";
import { isStoredLayout, normalizeLayout, starterLayouts, type Placement, type WorkspaceView } from "./widgets";

const isString = (value: unknown): value is string => typeof value === "string";
const isIds = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
const defaultIds: string[] = [];
const noAssignments: DashboardData["assignments"] = [];
const defaultNote = "Ask about the lab 4 extension";

function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="card-link">{children}<Icon name="arrow" /></Link>;
}
/** How soon it's due, to the hour on the day itself. Measured from the dashboard's own date and time, so the demo day works too. */
function DueChip({ dueDate, completed, today, minute }: { dueDate: string | null; completed: boolean; today: string; minute: number }) {
  const chip = completed ? { label: "Done", tone: "done" } : dueDate ? dueStatus(dueDate, today, minute) : { label: "No date", tone: "later" };
  return <span className={`status-chip ${chip.tone}`}>{chip.label}</span>;
}
/** Saved to-dos carry only a day; showing "12:00 AM" for them would be made up. */
function dueText(dueDate: string) {
  return format(parseISO(dueDate), dueDate.length <= 10 ? "EEE, MMM d" : "EEE, MMM d · h:mm a");
}
function clock(minutes: number) { return format(new Date(2026, 0, 1, Math.floor(minutes / 60), minutes % 60), "h:mm a"); }
function Empty({ children, href, action }: { children: ReactNode; href?: string; action?: string }) {
  return <div className="empty-state"><p>{children}</p>{href ? <ArrowLink href={href}>{action ?? "Get started"}</ArrowLink> : null}</div>;
}

/**
 * `preview` means changes stay on this device: the local demo, and the sample desktop that
 * visitors see before signing in. Each keeps its own `space` in device storage.
 */
export function useDashboardWidgets({ data, minute, view, preview, space, studyMode, setStudyMode, empty, setEmpty }: { data: DashboardData; minute: number; view: WorkspaceView; preview: boolean; space: "demo" | "sample" | "personal"; studyMode: boolean; setStudyMode: (value: boolean) => void; empty: boolean; setEmpty: (value: boolean) => void }) {
  const namespace = `4pointo.${space}.v1`;
  const [note, setNote] = useLocalPreference(`${namespace}.note`, preview ? defaultNote : "", isString);
  const [completedIds, setCompletedIds] = useLocalPreference(`${namespace}.completed`, defaultIds, isIds);
  // The demo has no database, so dates imported from a syllabus live on this device.
  const [imported] = useLocalPreference(importedKey(namespace), noAssignments, isAssignments);
  const [completedView, setCompletedView] = useState(false);
  const [selectedDay, setSelectedDay] = useState((parseISO(data.date).getDay() + 6) % 7);
  const [noteSaved, setNoteSaved] = useState(false);
  const [storageStatus, setStorageStatus] = useState("");
  const [liveCompleted, setLiveCompleted] = useState<Record<string, boolean>>({});
  const pendingTasks = useRef(new Set<string>());
  const [taskMessage, setTaskMessage] = useState("");
  const shown = empty ? emptyDashboard(data.date) : data;
  const assignments = [...shown.assignments, ...(preview && !empty ? imported : [])].sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9")).map((task) => ({ ...task, completed: preview ? completedIds.includes(task.id) ? !task.completed : task.completed : liveCompleted[task.id] ?? task.completed }));
  async function toggleTask(id: string, origin: Element) {
    const task = assignments.find((item) => item.id === id);
    if (!task || pendingTasks.current.has(id)) return;
    // Finishing the last thing on the list deserves a bigger moment than finishing one.
    if (!task.completed) celebrate(origin, assignments.filter((item) => !item.completed).length === 1 ? { pieces: 42, spread: 1.7 } : {});
    if (preview) { setCompletedIds(completedIds.includes(id) ? completedIds.filter((item) => item !== id) : [...completedIds, id]); return; }
    pendingTasks.current.add(id);
    setLiveCompleted((current) => ({ ...current, [id]: !task.completed }));
    try { await updateTodoItem(id, { title: task.title, dueDate: task.dueDate, courseId: task.courseId, completed: !task.completed }); setTaskMessage("Assignment updated."); }
    catch { setLiveCompleted((current) => ({ ...current, [id]: task.completed })); setTaskMessage("Couldn’t save this assignment. Try again."); }
    finally { pendingTasks.current.delete(id); }
  }
  const semesterGpa = useCountUp(shown.semesterGpa);
  const upcoming = assignments.filter((task) => !task.completed);
  const completed = assignments.filter((task) => task.completed);
  const todayClasses = shown.events.filter((event) => event.day === (parseISO(data.date).getDay() + 6) % 7 && event.kind === "class").length;
  const weekStart = startOfWeek(parseISO(data.date), { weekStartsOn: 1 });
  const selectedDate = addDays(weekStart, selectedDay);
  const dayKey = format(selectedDate, "yyyy-MM-dd");
  // Deadlines sit on the calendar beside classes: date-only ones lead the day, timed ones fall in order.
  const agenda = [
    ...upcoming.filter((task) => task.dueDate?.slice(0, 10) === dayKey).map((task) => {
      const timed = task.dueDate!.length > 10 ? parseISO(task.dueDate!) : null;
      return { id: `due-${task.id}`, at: timed ? timed.getHours() * 60 + timed.getMinutes() : -1, time: timed ? format(timed, "h:mm a") : "Due", title: task.title, side: task.course, kind: isExam(task.title) ? "exam" : "due" };
    }),
    ...shown.events.filter((event) => event.day === selectedDay).map((event) => ({ id: event.id, at: event.start, time: clock(event.start), title: event.title, side: clock(event.end), kind: event.kind })),
  ].sort((a, b) => a.at - b.at);
  const dueOn = (index: number) => upcoming.filter((task) => task.dueDate?.slice(0, 10) === format(addDays(weekStart, index), "yyyy-MM-dd")).length;
  const picks = pickNext(assignments, data.date, 3, minute);
  // With Do next on screen too, Assignments leaves out its picks rather than listing them twice.
  const [layout] = useLocalPreference<Placement[]>(`${namespace}.layout.${view}.v3`, starterLayouts[view], isStoredLayout);
  const pickedIds = new Set(studyMode || normalizeLayout(layout, view).some((item) => item.id === "priorities" && item.visible) ? picks.map(({ task }) => task.id) : []);
  const listed = upcoming.filter((task) => !pickedIds.has(task.id));
  const notices = buildNotices(assignments, data.date);
  const noticeKey = JSON.stringify(notices);
  // The header lives outside the desktop, so it hears about deadlines through a small shared store.
  useEffect(() => { publishNotices(JSON.parse(noticeKey)); }, [noticeKey]);
  function saveNote(value: string) {
    setNote(value); setNoteSaved(true);
    try { setStorageStatus(window.localStorage.getItem(`${namespace}.note`) ? "Saved on this device" : "Saved for this visit only"); }
    catch { setStorageStatus("Saved for this visit only · Device storage unavailable"); }
  }
  const content: Record<WidgetId, ReactNode> = {
    next: <>
      <div className="card-heading"><h2>{shown.nextClass?.status ?? "Next class"}</h2></div>
      {shown.nextClass ? <><h2 className="next-title">{shown.nextClass.title}</h2><p className="next-course">{shown.nextClass.code} <span>·</span> {shown.nextClass.professor === "Professor not provided" ? shown.nextClass.professor : <Link href={professorHref(shown.nextClass.professor)} className="next-professor" transitionTypes={["app-open"]} title="See what students say">{shown.nextClass.professor}</Link>}</p><div className="next-bottom"><div><p className="class-time">{shown.nextClass.time}</p><p className="class-room">{shown.nextClass.location}</p></div><Link href="/syllabus-tracker" className="class-open" aria-label="View next class"><Icon name="arrow" /></Link></div></> : <Empty href="/syllabus-tracker" action="Add courses">No classes added yet.</Empty>}
    </>,
    gpa: <>
      <div className="card-heading"><h2>GPA</h2></div>
      {shown.semesterGpa === null && shown.cumulativeGpa === null ? <Empty href="/gpa-calc?import=1" action="Bring in grades">No grades yet.</Empty> : <><div className="gpa-metric"><span className="gpa-number" aria-label={shown.semesterGpa?.toFixed(2) ?? "Not available"}>{semesterGpa?.toFixed(2) ?? "—"}</span><div><strong>Semester GPA ↗</strong><span>{shown.term} · 4.00 scale</span></div></div><p className="gpa-secondary">Cumulative GPA <strong>{shown.cumulativeGpa?.toFixed(2) ?? "Not available"}</strong></p><Link href="/gpa-calc?tab=what-if" className="what-if">Try a grade scenario<Icon name="arrow" /></Link></>}
    </>,
    degree: <>
      <div className="card-heading"><h2>Degree progress</h2></div>
      {shown.degree ? <><div className="degree-line"><span>{shown.degree.label}</span><strong>{shown.degree.completed} / {shown.degree.total} cr</strong></div><div className="degree-progress" role="progressbar" aria-label="Degree credits completed" aria-valuemin={0} aria-valuemax={shown.degree.total} aria-valuenow={shown.degree.completed}><span style={{ width: `${shown.degree.completed / shown.degree.total * 100}%` }} /></div></> : <Empty>No degree requirements yet.</Empty>}
    </>,
    assignments: <>
      <div className="card-heading"><h2>Assignments</h2></div>
      <div className="assignment-tabs" aria-label="Assignment view"><button aria-pressed={!completedView} onClick={() => setCompletedView(false)}>Upcoming <span>{upcoming.length}</span></button><button aria-pressed={completedView} onClick={() => setCompletedView(true)}>Completed <span>{completed.length}</span></button></div>
      {(completedView ? completed : [...listed, ...completed]).length ? <ul className="assignment-list">{(completedView ? completed : [...listed, ...completed]).slice(0, 4).map((task) => <li key={task.id} className={task.completed ? "task-complete" : ""}>
        <input type="checkbox" checked={task.completed} aria-label={`Mark ${task.title} ${task.completed ? "upcoming" : "complete"}`} onChange={(event) => void toggleTask(task.id, event.currentTarget)} />
        <div className="task-copy"><p>{task.title}</p><span>{task.course} · {task.dueDate ? dueText(task.dueDate) : "No due date"}</span></div><DueChip dueDate={task.dueDate} completed={task.completed} today={data.date} minute={minute} />
      </li>)}</ul> : <Empty>{completedView ? "Nothing completed yet." : pickedIds.size ? "The rest is in Do next." : "Nothing due."}</Empty>}
      {!completedView && pickedIds.size > 0 && <p className="assignment-note">{pickedIds.size} more {pickedIds.size === 1 ? "is" : "are"} in Do next</p>}
      <p className="task-message" role="status">{taskMessage}</p>
    </>,
    priorities: <>
      <div className="card-heading"><h2>Do next <span className="info-tip" tabIndex={0} role="img" aria-label="Picked by due date. Late work comes first, and exams, projects and papers count as due a few days early." title="Picked by due date. Late work comes first, and exams, projects and papers count as due a few days early.">i</span></h2></div>
      {picks.length ? <ol className="assignment-list priority-list">{picks.map(({ task, reason, tone }) => <li key={task.id}>
        <input type="checkbox" checked={false} aria-label={`Mark ${task.title} complete`} onChange={(event) => void toggleTask(task.id, event.currentTarget)} />
        <div className="task-copy"><p>{task.title}</p><span><b className={`priority-reason ${tone}`}>{reason}</b> · {task.course}</span></div>
      </li>)}</ol> : <Empty>Nothing due in the next two weeks.</Empty>}
    </>,
    calendar: <>
      <div className="card-heading"><h2>Calendar</h2><ArrowLink href="/syllabus-tracker?tab=calendar">{format(selectedDate, "MMMM yyyy")}</ArrowLink></div>
      <div className="week-days" aria-label="Choose a day">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => <button key={day} aria-pressed={selectedDay === index} aria-label={`${format(addDays(weekStart, index), "EEEE, MMMM d, yyyy")}${dueOn(index) ? `, ${dueOn(index)} due` : ""}`} onClick={() => setSelectedDay(index)}>{day.slice(0, 1)} {format(addDays(weekStart, index), "d")}{dueOn(index) > 0 && <i className="due-dot" aria-hidden="true" />}</button>)}</div>
      <p className="sr-only">Schedule for {format(selectedDate, "EEEE, MMMM d, yyyy")}</p>
      {agenda.length ? <ol className="calendar-events">{agenda.slice(0, 5).map((item) => <li key={item.id}><time>{item.time}</time><span className={`event-block event-${item.kind}`}><span>{item.title}</span><span className="event-duration">{item.side}</span></span></li>)}</ol> : <Empty>Nothing on {format(selectedDate, "EEEE")}.</Empty>}
      <div className="calendar-key"><span><i className="key-class" />Classes</span><span><i className="key-study" />Study</span><span><i className="key-personal" />Personal</span><span><i className="key-due" />Due</span></div>
    </>,
    notes: <>
      <div className="card-heading"><h2>Notes</h2><label htmlFor="personal-note" className="note-edit">Edit note<Icon name="note" /></label></div>
      <textarea id="personal-note" aria-label="Personal note" placeholder="Write something…" maxLength={2000} value={empty ? "" : note} onChange={(event) => { if (empty) setEmpty(false); saveNote(event.target.value); }} />
      <p className="metadata" role="status">{noteSaved ? storageStatus : ""}</p>
    </>,
    courses: <>
      <div className="card-heading"><h2>This semester</h2></div>
      {shown.courses.length ? <ul className="semester-courses">{shown.courses.slice(0, 6).map((course) => <li key={course.id}><Link href="/gpa-calc"><strong>{course.code}</strong><span>{course.title}</span><b>{course.grade}</b></Link></li>)}</ul> : <Empty href="/syllabus-tracker" action="Add courses">No courses yet.</Empty>}
      <div className="course-tool-links"><ArrowLink href="/gpa-calc?tab=calculator">Grade calculator</ArrowLink></div>
    </>,
    professor: <ProfessorWidget search={preview ? searchDemoProfessors : (name) => searchProfessors(name)} suggestions={shown.professors} signedIn={shown.signedIn} preview={preview} />,
    finals: <FinalsWidget courses={shown.courses} sampleWeights={preview && !empty ? demoFinalWeights : undefined} />,
    focus: <FocusTimer studyMode={studyMode} onStudyMode={() => setStudyMode(!studyMode)} />,
  };
  return { content, shown, assignments, todayClasses, namespace };
}
