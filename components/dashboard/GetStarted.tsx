"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CanvasCourse } from "@/apps/syllabus-tracker/backend/canvas/feed";
import type { AddedClass, CoursesResult, SetupResult } from "@/apps/syllabus-tracker/backend/canvas/setup";
import type { TimesResult } from "@/apps/syllabus-tracker/backend/courses/setClassTimes";
import type { AddClassesResult } from "@/apps/syllabus-tracker/backend/courses/addClasses";
import { classCode, isBlank, meetingProblem, newClassProblem, weekdayNames, type MeetingTime, type NewClass } from "@/apps/syllabus-tracker/backend/courses/meetingTimes";
import { ReminderOffer } from "../os/ReminderOffer";
import { countOnce } from "@/utils/funnel/client";

export type SetupActions = {
  readCourses: (link: string) => Promise<CoursesResult>;
  setUp: (link: string, codes: string[]) => Promise<SetupResult>;
  saveTimes: (times: MeetingTime[]) => Promise<TimesResult>;
  addClasses: (classes: NewClass[]) => Promise<AddClassesResult>;
};
type Step =
  | { at: "link" }
  | { at: "pick"; courses: CanvasCourse[] }
  | { at: "times"; classes: AddedClass[]; assignments: number }
  | { at: "typed" }
  | { at: "done"; classes: number; assignments: number; typed?: boolean };
type Draft = Omit<MeetingTime, "id">;
type Row = NewClass & { key: number };

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const canvasSteps = ["Canvas calendar", "Pick your classes", "Class times", "Done"];
const canvasOrder: Step["at"][] = ["link", "pick", "times", "done"];
const typedSteps = ["Your classes", "Done"];
const emptyRow = (key: number): Row => ({ key, code: "", title: "", days: [], start: "", end: "" });
const untouched = (row: NewClass) => !row.code.trim() && !row.title.trim() && isBlank(row);
const rowLimit = 12;
const dayLetters = ["M", "T", "W", "Th", "F", "Sa"];
const blank: Draft = { days: [], start: "", end: "" };
const unreachable = "Couldn't reach 4pointO. Try again in a minute.";

/**
 * A new student's first minute: paste the Canvas calendar link, keep the classes that are
 * theirs, say when they meet, and the desktop fills in with their week and their assignments.
 * No Canvas? They type their classes in instead. Either way it ends on their own desktop, with
 * a walk-through there if they want one. `onClose(finished)`: false when they skipped setup.
 */
export function GetStarted({ actions, demo = false, onImported, onClose, onTour }: { actions: SetupActions; demo?: boolean; onImported: () => void; onClose: (finished: boolean) => void; onTour: () => void }) {
  const [step, setStep] = useState<Step>({ at: "link" });
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [times, setTimes] = useState<Record<string, Draft>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  const typed = step.at === "typed" || (step.at === "done" && Boolean(step.typed));
  const steps = typed ? typedSteps : canvasSteps;
  const current = typed ? (step.at === "typed" ? 0 : 1) : canvasOrder.indexOf(step.at);
  // Each step's heading takes focus when it arrives, so a screen reader hears where it is.
  const card = useRef<HTMLElement>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) card.current?.querySelector<HTMLElement>("h2")?.focus();
    started.current = true;
    if (step.at === "done" && !demo) countOnce("setup");
  }, [step.at, demo]);

  async function run<T>(work: () => Promise<T>, then: (result: T) => void) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { then(await work()); }
    catch { setError(unreachable); }
    finally { setBusy(false); }
  }

  function readCourses(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => actions.readCourses(link), (result) => {
      if (result.ok) setStep({ at: "pick", courses: result.courses });
      else setError(result.error);
    });
  }

  function setUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const codes = form.getAll("class").map(String);
    void run(() => actions.setUp(link, codes), (result) => {
      if (!result.ok) { setError(result.error); return; }
      onImported();
      setStep(result.classes.length
        ? { at: "times", classes: result.classes, assignments: result.assignments }
        : { at: "done", classes: 0, assignments: result.assignments });
    });
  }

  const timeOf = (id: string) => times[id] ?? blank;
  function change(id: string, next: Partial<Draft>) {
    setTimes((all) => ({ ...all, [id]: { ...(all[id] ?? blank), ...next } }));
    setProblems((all) => { const next = { ...all }; delete next[id]; return next; });
  }
  function toggleDay(id: string, day: number) {
    const days = timeOf(id).days;
    change(id, { days: days.includes(day) ? days.filter((item) => item !== day) : [...days, day] });
  }

  function saveTimes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step.at !== "times") return;
    const { classes, assignments } = step;
    const filled = classes.filter((item) => !isBlank(timeOf(item.id)));
    const found = Object.fromEntries(filled.flatMap((item) => { const problem = meetingProblem(timeOf(item.id)); return problem ? [[item.id, problem]] : []; }));
    setProblems(found);
    const first = classes.find((item) => found[item.id]);
    if (first) {
      setError(`Check the times for ${first.code}.`);
      card.current?.querySelector<HTMLElement>(`[data-class="${first.id}"] button, [data-class="${first.id}"] input`)?.focus();
      return;
    }
    const done = { at: "done" as const, classes: classes.length, assignments };
    if (!filled.length) { setStep(done); return; }
    void run(() => actions.saveTimes(filled.map((item) => ({ id: item.id, ...timeOf(item.id) }))), (result) => {
      if (!result.ok) { setError(result.error); return; }
      onImported();
      setStep(done);
    });
  }

  function changeRow(key: number, next: Partial<NewClass>) {
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...next } : row)));
    setProblems((all) => { const next = { ...all }; delete next[`row-${key}`]; return next; });
  }
  function toggleRowDay(row: Row, day: number) {
    changeRow(row.key, { days: row.days.includes(day) ? row.days.filter((item) => item !== day) : [...row.days, day] });
  }
  function addRow() {
    const key = Math.max(...rows.map((row) => row.key)) + 1;
    setRows((all) => [...all, emptyRow(key)]);
    requestAnimationFrame(() => card.current?.querySelector<HTMLElement>(`[data-row="${key}"] input`)?.focus());
  }
  function removeRow(key: number) {
    setRows((all) => all.filter((row) => row.key !== key));
    setProblems((all) => { const next = { ...all }; delete next[`row-${key}`]; return next; });
    requestAnimationFrame(() => card.current?.querySelector<HTMLElement>(".setup-more, [data-row] input")?.focus());
  }

  function addTyped(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filled = rows.filter((row) => !untouched(row));
    const found = Object.fromEntries(filled.flatMap((row) => { const problem = newClassProblem(row); return problem ? [[`row-${row.key}`, problem]] : []; }));
    setProblems(found);
    const first = filled.find((row) => found[`row-${row.key}`]) ?? (filled.length ? undefined : rows[0]);
    if (first) {
      setError(filled.length ? `Check ${classCode(first.code) || `class ${rows.indexOf(first) + 1}`}.` : "Add at least one class.");
      card.current?.querySelector<HTMLElement>(`[data-row="${first.key}"] input`)?.focus();
      return;
    }
    void run(() => actions.addClasses(filled.map(({ code, title, days, start, end }) => ({ code, title, days, start, end }))), (result) => {
      if (!result.ok) { setError(result.error); return; }
      onImported();
      setStep({ at: "done", classes: result.added, assignments: 0, typed: true });
    });
  }

  return <section ref={card} className="setup-card" aria-labelledby="setup-title">
    <ol className="setup-steps">
      {steps.map((label, index) => <li key={label} aria-current={index === current ? "step" : undefined} data-done={index < current || undefined}><span aria-hidden="true">{index < current ? "✓" : index + 1}</span>{label}</li>)}
    </ol>

    {step.at === "link" && <form onSubmit={readCourses} noValidate>
      <h2 id="setup-title" tabIndex={-1}>Import your Canvas calendar</h2>
      <p>You don&apos;t sign in to Canvas. It gives you a private link to your calendar, and we read your classes and due dates from it.</p>
      <ol className="setup-howto">
        <li><span>In Canvas, open <strong>Calendar</strong></span></li>
        <li><span>Click <strong>Calendar Feed</strong> at the bottom right</span></li>
        <li><span>Copy the link and paste it below</span></li>
      </ol>
      <div className="setup-field">
        <label htmlFor="setup-feed" className="sr-only">Canvas calendar feed link</label>
        <input id="setup-feed" type="url" inputMode="url" autoComplete="off" spellCheck={false} value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://sjsu.instructure.com/feeds/calendars/user_…" />
        <button type="submit" className="button dark" disabled={busy || !link.trim()}>{busy ? "Reading Canvas…" : "Continue"}</button>
      </div>
      {error && <p className="setup-error" role="alert">{error}</p>}
      <p className="setup-note">Only due dates and class names come over, not grades or messages. New assignments come in on their own when you open your desktop, every few hours at most.</p>
      <div className="setup-other">
        <button type="button" className="text-button" onClick={() => { setError(""); setStep({ at: "typed" }); }}>No Canvas? Type in your classes</button>
        <button type="button" className="text-button" onClick={() => onClose(false)}>Skip for now</button>
      </div>
    </form>}

    {step.at === "pick" && <form onSubmit={setUp}>
      <h2 id="setup-title" tabIndex={-1}>Pick your classes</h2>
      {step.courses.length
        ? <><p>These are in your Canvas this semester. Uncheck any that aren&apos;t classes.</p>
          <ul className="setup-classes">{step.courses.map((course) => <li key={course.code}><label>
            <input type="checkbox" name="class" value={course.code} defaultChecked={course.numbered} />
            <span><strong>{course.code}</strong>{course.title && course.title !== course.code && <span>{course.title}</span>}</span>
            <small>{plural(course.assignments, "assignment")}</small>
          </label></li>)}</ul></>
        : <p>Canvas has no assignments for you this semester yet. Import anyway and they&apos;ll come in as your instructors post them.</p>}
      {error && <p className="setup-error" role="alert">{error}</p>}
      <div className="setup-actions">
        <button type="button" className="text-button" onClick={() => { setError(""); setStep({ at: "link" }); }} disabled={busy}>Back</button>
        <button type="submit" className="button dark" disabled={busy}>{busy ? "Adding…" : step.courses.length ? "Add classes" : "Import calendar"}</button>
      </div>
    </form>}

    {step.at === "times" && <form onSubmit={saveTimes} noValidate>
      <h2 id="setup-title" tabIndex={-1}>When do your classes meet?</h2>
      <p>For your week and the Next class card. Leave out any you&apos;re not sure of and add them later in Courses.</p>
      <ul className="setup-times">{step.classes.map((item) => {
        const time = timeOf(item.id);
        const problem = problems[item.id];
        return <li key={item.id}><fieldset data-class={item.id} aria-invalid={Boolean(problem) || undefined}>
          <legend><strong>{item.code}</strong>{item.title && item.title !== item.code && <span>{item.title}</span>}</legend>
          <div className="setup-days">{dayLetters.map((letter, day) => <button key={letter} type="button" aria-label={weekdayNames[day]} aria-pressed={time.days.includes(day)} onClick={() => toggleDay(item.id, day)}>{letter}</button>)}</div>
          <div className="setup-clock">
            <label>Starts<input type="time" value={time.start} onChange={(event) => change(item.id, { start: event.target.value })} /></label>
            <label>Ends<input type="time" value={time.end} onChange={(event) => change(item.id, { end: event.target.value })} /></label>
          </div>
          {problem && <p className="setup-problem">{problem}</p>}
        </fieldset></li>;
      })}</ul>
      {error && <p className="setup-error" role="alert">{error}</p>}
      <div className="setup-actions">
        <button type="button" className="text-button" onClick={() => setStep({ at: "done", classes: step.classes.length, assignments: step.assignments })} disabled={busy}>Skip</button>
        <button type="submit" className="button dark" disabled={busy}>{busy ? "Saving…" : "Save times"}</button>
      </div>
    </form>}

    {step.at === "typed" && <form onSubmit={addTyped} noValidate>
      <h2 id="setup-title" tabIndex={-1}>Add your classes</h2>
      <p>The code is enough to start. Add when each one meets for your week and the Next class card, or leave that for later.</p>
      <ul className="setup-times setup-typed">{rows.map((row, index) => {
        const problem = problems[`row-${row.key}`];
        const name = `Class ${index + 1}`;
        return <li key={row.key}><fieldset data-row={row.key} aria-invalid={Boolean(problem) || undefined}>
          <legend><strong>{name}</strong></legend>
          {rows.length > 1 && <button type="button" className="text-button setup-remove" aria-label={`Remove ${name.toLowerCase()}`} onClick={() => removeRow(row.key)}>Remove</button>}
          <div className="setup-names">
            <label>Code<input value={row.code} onChange={(event) => changeRow(row.key, { code: event.target.value })} placeholder="CS 146" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} /></label>
            <label>Name (optional)<input value={row.title} onChange={(event) => changeRow(row.key, { title: event.target.value })} placeholder="Data Structures and Algorithms" autoComplete="off" maxLength={90} /></label>
          </div>
          <div className="setup-days">{dayLetters.map((letter, day) => <button key={letter} type="button" aria-label={weekdayNames[day]} aria-pressed={row.days.includes(day)} onClick={() => toggleRowDay(row, day)}>{letter}</button>)}</div>
          <div className="setup-clock">
            <label>Starts<input type="time" value={row.start} onChange={(event) => changeRow(row.key, { start: event.target.value })} /></label>
            <label>Ends<input type="time" value={row.end} onChange={(event) => changeRow(row.key, { end: event.target.value })} /></label>
          </div>
          {problem && <p className="setup-problem">{problem}</p>}
        </fieldset></li>;
      })}</ul>
      {rows.length < rowLimit && <button type="button" className="text-button setup-more" onClick={addRow}>Add another class</button>}
      {error && <p className="setup-error" role="alert">{error}</p>}
      <div className="setup-actions">
        <button type="button" className="text-button" onClick={() => { setError(""); setProblems({}); setStep({ at: "link" }); }} disabled={busy}>Back</button>
        <button type="submit" className="button dark" disabled={busy}>{busy ? "Adding…" : "Add classes"}</button>
      </div>
    </form>}

    {step.at === "done" && <div>
      <h2 id="setup-title" tabIndex={-1}>You&apos;re set</h2>
      <p role="status">{step.typed
        ? `${plural(step.classes, "class", "classes")} added. For assignments, drop a syllabus PDF on the desktop or connect Canvas in Courses.`
        : `${plural(step.classes, "class", "classes")} and ${plural(step.assignments, "assignment")} from Canvas. New assignments come in on their own.`}</p>
      <ReminderOffer demo={demo} />
      <div className="setup-actions">
        <button type="button" className="text-button" onClick={onTour}>Show me around</button>
        <button type="button" className="button dark" onClick={() => onClose(true)}>Show my desktop</button>
      </div>
    </div>}
  </section>;
}
