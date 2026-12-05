"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CanvasCourse } from "@/apps/syllabus-tracker/backend/canvas/feed";
import type { CoursesResult, SetupResult } from "@/apps/syllabus-tracker/backend/canvas/setup";

export type SetupActions = {
  readCourses: (link: string) => Promise<CoursesResult>;
  setUp: (link: string, codes: string[]) => Promise<SetupResult>;
};
type Step = { at: "link" } | { at: "pick"; courses: CanvasCourse[] } | { at: "done"; classes: number; assignments: number };

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const steps = ["Connect Canvas", "Pick your classes", "Done"];

/**
 * A new student's first minute: paste the Canvas calendar link, keep the classes that are
 * theirs, and the desktop fills in with their assignments.
 */
export function GetStarted({ actions, onImported, onClose }: { actions: SetupActions; onImported: () => void; onClose: () => void }) {
  const [step, setStep] = useState<Step>({ at: "link" });
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = step.at === "link" ? 0 : step.at === "pick" ? 1 : 2;
  // Each step's heading takes focus when it arrives, so a screen reader hears where it is.
  const card = useRef<HTMLElement>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) card.current?.querySelector<HTMLElement>("h2")?.focus();
    started.current = true;
  }, [current]);

  async function run<T>(work: () => Promise<T>, then: (result: T) => void) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { then(await work()); }
    catch { setError("Couldn't reach Canvas. Try again in a minute."); }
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
      setStep({ at: "done", classes: result.classes, assignments: result.assignments });
      onImported();
    });
  }

  return <section ref={card} className="setup-card" aria-labelledby="setup-title">
    <ol className="setup-steps">
      {steps.map((label, index) => <li key={label} aria-current={index === current ? "step" : undefined} data-done={index < current || undefined}><span aria-hidden="true">{index < current ? "✓" : index + 1}</span>{label}</li>)}
    </ol>

    {step.at === "link" && <form onSubmit={readCourses} noValidate>
      <h2 id="setup-title" tabIndex={-1}>Bring in your classes from Canvas</h2>
      <p>In Canvas, open Calendar and click Calendar Feed at the bottom right. Copy the link and paste it here.</p>
      <div className="setup-field">
        <label htmlFor="setup-feed" className="sr-only">Canvas calendar feed link</label>
        <input id="setup-feed" type="url" inputMode="url" autoComplete="off" spellCheck={false} value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://sjsu.instructure.com/feeds/calendars/user_…" />
        <button type="submit" className="button dark" disabled={busy || !link.trim()}>{busy ? "Reading Canvas…" : "Continue"}</button>
      </div>
      {error && <p className="setup-error" role="alert">{error}</p>}
      <div className="setup-other">
        <Link href="/syllabus-tracker" className="text-button">Add classes yourself</Link>
        <button type="button" className="text-button" onClick={onClose}>Skip for now</button>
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
        : <p>Canvas has no assignments for you this semester yet. Connect anyway and they&apos;ll come in as your instructors post them.</p>}
      {error && <p className="setup-error" role="alert">{error}</p>}
      <div className="setup-actions">
        <button type="button" className="text-button" onClick={() => { setError(""); setStep({ at: "link" }); }} disabled={busy}>Back</button>
        <button type="submit" className="button dark" disabled={busy}>{busy ? "Adding…" : step.courses.length ? "Add classes" : "Connect Canvas"}</button>
      </div>
    </form>}

    {step.at === "done" && <div>
      <h2 id="setup-title" tabIndex={-1}>You&apos;re set</h2>
      <p role="status">{plural(step.classes, "class", "classes")} and {plural(step.assignments, "assignment")} from Canvas. New assignments come in on their own.</p>
      <div className="setup-actions"><button type="button" className="button dark" onClick={onClose}>Show my desktop</button></div>
    </div>}
  </section>;
}
