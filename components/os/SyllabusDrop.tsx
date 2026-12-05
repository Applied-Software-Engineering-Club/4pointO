"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { addUserCourse } from "@/apps/syllabus-tracker/backend/courses/addUserCourse";
import { listUserCourses } from "@/apps/syllabus-tracker/backend/courses/listUserCourses";
import { progressSliderMax } from "@/apps/syllabus-tracker/backend/courses/userCourse";
import { addTodoItem } from "@/apps/syllabus-tracker/backend/todo/addTodoItem";
import type { ParsedSyllabus } from "@/utils/syllabus/parseSyllabus";
import type { DashboardAssignment } from "../dashboard/model";
import { courseKey, finalWeightOf, gradingKey, isGradingStore, type GradingStore } from "../dashboard/finals";
import { useLocalPreference } from "../dashboard/useLocalPreference";
import { openAuth } from "./auth";

/** Anything can ask for the file picker, e.g. the Finals widget. */
export const chooseSyllabusEvent = "4pointo:choose-syllabus";
export const importedKey = (namespace: string) => `${namespace}.imported`;
export function isAssignments(value: unknown): value is DashboardAssignment[] {
  return Array.isArray(value) && value.every((item) => typeof item === "object" && item !== null && typeof item.id === "string" && typeof item.title === "string" && typeof item.course === "string" && typeof item.completed === "boolean");
}

const emptyStore: GradingStore = {};
const noAssignments: DashboardAssignment[] = [];
// Files dragged onto an open app window (or its own file picker) belong to that app.
const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes("Files")) && !(event.target instanceof Element && event.target.closest(".app-window, input[type=file], dialog[open]"));
const capped = (count: number) => Math.min(count, progressSliderMax);

type Status = { phase: "idle" } | { phase: "reading"; name: string } | { phase: "error"; message: string } | { phase: "review"; syllabus: ParsedSyllabus } | { phase: "saving" };

/**
 * Drop a syllabus PDF anywhere on the desktop. It's read on the server, then shown for review
 * before its deadlines become to-dos and its grading feeds the Finals widget.
 */
export function SyllabusDrop({ preview, visitor = false, namespace, today }: { preview: boolean; visitor?: boolean; namespace: string; today: string }) {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<Status>({ phase: "idle" });
  const [done, setDone] = useState("");
  const [store, setStore] = useLocalPreference(gradingKey, emptyStore, isGradingStore);
  const [imported, setImported] = useLocalPreference(importedKey(namespace), noAssignments, isAssignments);
  const sheet = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const read = useRef<(file: File) => void>(() => {});
  const asVisitor = useRef(visitor);

  async function readFile(file: File) {
    // A syllabus needs an account to land in: a visitor is asked to sign up instead.
    if (visitor) { openAuth("sign-up"); return; }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus({ phase: "error", message: "That isn’t a PDF. Drop a syllabus PDF." });
      if (!sheet.current?.open) sheet.current?.showModal();
      return;
    }
    setStatus({ phase: "reading", name: file.name });
    setDone("");
    if (!sheet.current?.open) sheet.current?.showModal();
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await fetch("/api/parse-syllabus", { method: "POST", body });
      const data = (await response.json()) as ParsedSyllabus & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "The syllabus couldn’t be read.");
      setStatus({ phase: "review", syllabus: data });
    } catch (caught) {
      setStatus({ phase: "error", message: caught instanceof Error ? caught.message : "The syllabus couldn’t be read." });
    }
  }
  useEffect(() => { read.current = (file) => void readFile(file); asVisitor.current = visitor; });

  useEffect(() => {
    let depth = 0;
    const enter = (event: DragEvent) => { if (!hasFiles(event)) return; event.preventDefault(); depth += 1; setDragging(true); };
    const over = (event: DragEvent) => { if (!hasFiles(event)) return; event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = "copy"; };
    const leave = (event: DragEvent) => { if (!event.dataTransfer?.types.includes("Files")) return; depth = Math.max(0, depth - 1); if (!depth) setDragging(false); };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      const file = event.dataTransfer?.files[0];
      if (file) read.current(file);
    };
    const choose = () => { if (asVisitor.current) openAuth("sign-up"); else picker.current?.click(); };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener(chooseSyllabusEvent, choose);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener(chooseSyllabusEvent, choose);
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.phase !== "review") return;
    const { syllabus } = status;
    const form = new FormData(event.currentTarget);
    const code = String(form.get("code") ?? "").trim();
    const name = String(form.get("name") ?? "").trim() || code;
    const picked = syllabus.dates.filter((_, index) => form.get(`date-${index}`) === "on");
    if (!code) return;
    setStatus({ phase: "saving" });

    if (syllabus.grading.length || syllabus.cutoffs.length) {
      const key = courseKey(code);
      setStore({ ...store, [key]: { grading: syllabus.grading, cutoffs: syllabus.cutoffs, finalWeight: finalWeightOf(syllabus.grading) ?? store[key]?.finalWeight ?? null } });
    }

    try {
      if (preview) {
        const fresh = picked.map((item) => ({ id: `imported-${courseKey(code)}-${item.date}-${item.title}`, title: item.title, course: code, dueDate: `${item.date}T23:59:00`, completed: false }));
        const ids = new Set(fresh.map((item) => item.id));
        setImported([...imported.filter((item) => !ids.has(item.id)), ...fresh]);
      } else {
        const existing = (await listUserCourses()).find((course) => courseKey(course.courseNumber) === courseKey(code));
        const count = (kind: string) => capped(syllabus.dates.filter((item) => item.kind === kind).length);
        const counts = { homeworkCompleted: 0, homeworkTotal: count("assignment") + count("quiz"), examsCompleted: 0, examsTotal: count("exam"), projectsCompleted: 0, projectsTotal: count("project") };
        let courseId = existing?.id;
        if (!courseId) {
          const draft = { ...syllabus, ...counts, courseNumber: code, courseName: name };
          // Times read from a PDF can be off; the course still matters more than its meeting time.
          courseId = (await addUserCourse(draft).catch(() => addUserCourse({ ...draft, courseStart: "", courseEnd: "", officeHoursStart: "", officeHoursEnd: "", professorEmail: "" }))).id;
        }
        for (const item of picked) await addTodoItem({ title: item.title, dueDate: item.date, courseId });
        router.refresh();
      }
      setDone(`${code} added${picked.length ? ` · ${picked.length} ${picked.length === 1 ? "date" : "dates"}` : ""}`);
      setStatus({ phase: "idle" });
      sheet.current?.close();
    } catch (caught) {
      setStatus({ phase: "error", message: caught instanceof Error ? caught.message : "Couldn’t add this syllabus." });
    }
  }

  const syllabus = status.phase === "review" ? status.syllabus : null;
  const total = syllabus?.grading.reduce((sum, item) => sum + item.weight, 0) ?? 0;
  const finalWeight = syllabus ? finalWeightOf(syllabus.grading) : null;

  return <>
    <input ref={picker} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void readFile(file); }} />
    <div className={`syllabus-drop ${dragging ? "is-active" : ""}`} aria-hidden="true">
      <div className="syllabus-drop-target"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5M12 18v-6M9.5 14.5 12 12l2.5 2.5" /></svg><strong>Drop a syllabus</strong></div>
    </div>
    {done && <p className="syllabus-toast" role="status" onAnimationEnd={() => setDone("")}>{done}</p>}
    <dialog ref={sheet} className="customize-dialog syllabus-sheet" aria-labelledby="syllabus-sheet-title" onClose={() => { if (status.phase !== "saving") setStatus({ phase: "idle" }); }}>
      {status.phase === "reading" && <div className="syllabus-reading" role="status"><span className="syllabus-spinner" aria-hidden="true" /><h2 id="syllabus-sheet-title">Reading</h2><p>{status.name}</p></div>}
      {status.phase === "saving" && <div className="syllabus-reading" role="status"><span className="syllabus-spinner" aria-hidden="true" /><h2 id="syllabus-sheet-title">Adding</h2></div>}
      {status.phase === "error" && <>
        <h2 id="syllabus-sheet-title">Couldn’t read that</h2>
        <p>{status.message}</p>
        <div className="button-row"><button type="button" className="button" onClick={() => sheet.current?.close()}>Close</button><button type="button" className="button dark" onClick={() => picker.current?.click()}>Choose another</button></div>
      </>}
      {syllabus && <form onSubmit={save}>
        <h2 id="syllabus-sheet-title">{syllabus.term || "Syllabus"}</h2>
        <div className="syllabus-course">
          <label>Course<input name="code" defaultValue={syllabus.courseNumber} maxLength={20} required placeholder="CS 146" /></label>
          <label>Name<input name="name" defaultValue={syllabus.courseName} maxLength={120} /></label>
        </div>
        {syllabus.professorName && <p className="syllabus-meta">{syllabus.professorName}{syllabus.courseDays && ` · ${syllabus.courseDays}`}</p>}

        {syllabus.grading.length > 0 && <section aria-labelledby="syllabus-grading"><h3 id="syllabus-grading">Grading <span>{total}%</span></h3>
          <ul className="syllabus-grading">{syllabus.grading.map((item) => <li key={item.name} className={item.weight === finalWeight && /final/i.test(item.name) ? "is-final" : ""}>
            <span>{item.name}</span><b>{item.weight}%</b><i style={{ width: `${Math.min(100, item.weight / Math.max(total, 100) * 100)}%` }} />
          </li>)}</ul>
        </section>}

        {syllabus.cutoffs.length > 0 && <section aria-labelledby="syllabus-cutoffs"><h3 id="syllabus-cutoffs">Cutoffs</h3>
          <ul className="syllabus-cutoffs">{syllabus.cutoffs.map((cutoff) => <li key={cutoff.letter}><b>{cutoff.letter}</b>{cutoff.min}</li>)}</ul>
        </section>}

        {syllabus.dates.length > 0 && <fieldset><legend><h3>Dates <span>{syllabus.dates.filter((item) => item.date >= today).length} ahead</span></h3></legend>
          <ul className="syllabus-dates">{syllabus.dates.map((item, index) => <li key={`${item.date}-${item.title}`}>
            <label><input type="checkbox" name={`date-${index}`} defaultChecked={item.date >= today} /><time dateTime={item.date}>{format(parseISO(item.date), "MMM d")}</time><span>{item.title}</span><em className={`kind-${item.kind}`}>{item.kind}</em></label>
          </li>)}</ul>
        </fieldset>}

        {!syllabus.grading.length && !syllabus.cutoffs.length && !syllabus.dates.length && <p>No grading or dates found in this PDF.</p>}
        <div className="button-row"><button type="button" className="button" onClick={() => sheet.current?.close()}>Cancel</button><button type="submit" className="button dark">Add to 4pointO</button></div>
      </form>}
    </dialog>
  </>;
}
