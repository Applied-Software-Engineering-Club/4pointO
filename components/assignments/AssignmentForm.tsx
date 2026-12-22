"use client";
import { format, parseISO } from "date-fns";
import { useEffect, useState, type FormEvent } from "react";
import type { UserCourse } from "@/apps/syllabus-tracker/backend/courses/userCourse";
import { Icon } from "../dashboard/Icon";
import { nextWeek, parseQuickAdd, tomorrow } from "./quickAdd";
import { assignmentStore, dayOf, type Assignment } from "./store";

/** Classes from the last time the window was open, so they're there at once the next time. */
let lastCourses: UserCourse[] = [];

/** Adding (type it all in one line) or editing. A class or date picked by hand wins over the typed one. */
export function AssignmentForm({ item, today, loadCourses, keyOn, onKeyOn }: { item: Assignment | null; today: string; loadCourses: () => Promise<UserCourse[]>; keyOn: boolean; onKeyOn: (on: boolean) => void }) {
  const [courses, setCourses] = useState<UserCourse[]>(lastCourses);
  const [text, setText] = useState(item?.title ?? "");
  // Undefined follows the line; null is none.
  const [pickedCourse, setPickedCourse] = useState<string | null | undefined>(item ? item.courseId : undefined);
  const [pickedDate, setPickedDate] = useState<string | null | undefined>(item ? dayOf(item.dueDate) : undefined);
  // Clearing what was typed puts its words back in the title, where they stay even if another is picked.
  const [kept, setKept] = useState({ course: false, date: false });
  function pickCourse(id: string | null) { setPickedCourse(id); if (id === null) setKept((words) => ({ ...words, course: true })); }
  function pickDate(day: string | null) { setPickedDate(day); if (day === null) setKept((words) => ({ ...words, date: true })); }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadCourses().then((loaded) => { lastCourses = loaded; if (active) setCourses(loaded); })
      .catch(() => { if (active) setError("Couldn’t load your classes."); });
    return () => { active = false; };
    // Loaded once each time the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const read = item
    ? { title: text.trim(), courseId: null, dueDate: null }
    : parseQuickAdd(text, { today, courses: courses.map((course) => ({ id: course.id, code: course.courseNumber })), skip: kept });
  const courseId = pickedCourse === undefined ? read.courseId : pickedCourse;
  const dueDate = pickedDate === undefined ? read.dueDate : pickedDate;
  const code = courses.find((course) => course.id === courseId)?.courseNumber ?? (item && courseId === item.courseId ? item.course : "Assignment");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!read.title) { setError("Give it a name."); return; }
    if (read.title.length > 200) { setError("That name is too long."); return; }
    const fields = { title: read.title, dueDate, courseId, course: code };
    if (item) { assignmentStore.edit(item, fields); assignmentStore.closeSheet(); return; }
    setSaving(true);
    try { await assignmentStore.add(fields); assignmentStore.closeSheet(); }
    catch { setError("Couldn’t save this assignment. Try again."); setSaving(false); }
  }

  const shortcuts = [["Today", today], ["Tomorrow", tomorrow(today)], ["Next week", nextWeek(today)], ["No date", null]] as const;
  return <form onSubmit={save} noValidate>
    <div className="dialog-heading"><h2 id="assignment-sheet-title">{item ? "Edit assignment" : "Add an assignment"}</h2><button type="button" className="icon-button" aria-label="Close" onClick={() => assignmentStore.closeSheet()}><Icon name="close" /></button></div>
    <label className="assignment-line">{item ? "Title" : "What’s due?"}
      <input data-first value={text} maxLength={240} autoComplete="off" enterKeyHint="done" placeholder={item ? undefined : "Lab 5 CS 147 Fri 5pm"} aria-describedby={item ? undefined : "assignment-reads"} onChange={(event) => { setText(event.target.value); setError(""); }} />
    </label>
    {!item && <p id="assignment-reads" className="assignment-reads">{read.title ? <><strong>{read.title}</strong>{[courseId && code, dueDate && format(parseISO(dueDate), "EEE, MMM d")].filter(Boolean).map((part) => <span key={part}> · {part}</span>)}</> : "Type the class and day too, and they’ll fill in."}</p>}
    <div className="assignment-fields">
      <label>Class
        <select value={courseId ?? ""} onChange={(event) => pickCourse(event.target.value || null)}>
          <option value="">None</option>
          {courses.map((course) => <option key={course.id} value={course.id}>{course.courseNumber}</option>)}
          {courseId && !courses.some((course) => course.id === courseId) && <option value={courseId}>{code}</option>}
        </select>
      </label>
      <label>Due
        <input type="date" value={dueDate ?? ""} onChange={(event) => pickDate(event.target.value || null)} />
      </label>
    </div>
    <div className="date-shortcuts" role="group" aria-label="Due date shortcuts">{shortcuts.map(([label, day]) => <button key={label} type="button" aria-pressed={dueDate === day} onClick={() => pickDate(day)}>{label}</button>)}</div>
    <p className="assignment-error" role="alert">{error}</p>
    <div className="assignment-actions">
      {item && <button type="button" className="text-button assignment-delete" onClick={() => { assignmentStore.closeSheet(); assignmentStore.remove(item); }}>Delete</button>}
      <button type="button" className="button" onClick={() => assignmentStore.closeSheet()}>Cancel</button>
      <button type="submit" className="button dark" disabled={saving}>{item ? "Save" : saving ? "Adding" : "Add"}</button>
    </div>
    {!item && <label className="assignment-key"><input type="checkbox" checked={keyOn} onChange={(event) => onKeyOn(event.target.checked)} />Press <kbd>N</kbd> anywhere to open this</label>}
  </form>;
}
