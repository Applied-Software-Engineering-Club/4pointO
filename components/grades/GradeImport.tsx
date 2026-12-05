"use client";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { DisplayUserCourse } from "@/apps/calculator-app/backend/courses/listUserCourses";
import type { TranscriptCourse } from "@/apps/course-planner/backend/parseTranscript";
import { letterFor, parseCanvasGrades, type FoundGrade } from "@/apps/calculator-app/backend/grades/canvasGrades";
import { gradeLetters, matchGrades, transcriptGrades, type CatalogUnits, type ImportRow } from "@/apps/calculator-app/backend/grades/matchGrades";
import { lookUpUnits, saveImportedGrades } from "@/apps/calculator-app/backend/grades/importGrades";
import { toSaveRows, type SaveRow } from "@/apps/calculator-app/backend/grades/saveRows";
import { openAuth } from "../os/auth";
import { readScreenshot } from "./readScreenshot";

type Step = { at: "choose" } | { at: "reading"; what: string } | { at: "check"; rows: ImportRow[]; from: "canvas" | "transcript" };

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const pacificToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const shown = (letter: string | null, percent: number | null) => [letter, percent === null ? "" : `${percent}%`].filter(Boolean).join(" · ");
const unreachable = "Couldn't reach 4pointO. Try again in a minute.";

/** What a save did, in a line: "Added 1 class and updated 2 grades." */
export function savedMessage(added: number, updated: number) {
  const parts = [added ? `added ${plural(added, "class", "classes")}` : "", updated ? `updated ${plural(updated, "grade")}` : ""].filter(Boolean);
  const line = parts.join(" and ") || "nothing changed";
  return `${line[0].toUpperCase()}${line.slice(1)}.`;
}

/** The demo's save: the same changes, made to the sample courses for this visit only. */
function saveInMemory(courses: DisplayUserCourse[], rows: SaveRow[]) {
  const next = [...courses];
  for (const row of rows) {
    const grades = { letterGrade: row.letter ?? "", percentGrade: row.percent ?? "", credits: String(row.units) };
    const at = next.findIndex((course) => course.id === row.existingId);
    if (at >= 0) next[at] = { ...next[at], ...grades };
    else next.push({ id: `imported-${row.season}-${row.year}-${row.code}`, courseName: row.code, season: row.season, year: row.year, ...grades });
  }
  return next;
}

/**
 * Brings grades into Grades without typing: this semester's from Canvas (a screenshot, read on
 * this device, or the Grades page's text) and past semesters' from the transcript. Everything
 * found is shown to check before anything is saved.
 */
export function GradeImport({ courses, preview, signedIn, onSaved, onClose }: { courses: DisplayUserCourse[]; preview: boolean; signedIn: boolean; onSaved: (courses: DisplayUserCourse[], message: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>({ at: "choose" });
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);
  // Each step's heading takes focus when it arrives, as in setup.
  useEffect(() => { dialog.current?.querySelector<HTMLElement>("h2")?.focus(); }, [step.at]);

  async function check(found: FoundGrade[], from: "canvas" | "transcript", nothing: string) {
    if (!found.length) { setStep({ at: "choose" }); setError(nothing); return; }
    const known = new Set(found.filter((grade) => grade.units === null).map((grade) => grade.code));
    const catalog: CatalogUnits = preview || !known.size ? {} : await lookUpUnits([...known]).catch(() => ({}));
    setStep({ at: "check", rows: matchGrades(found, courses, catalog), from });
  }

  function readText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    void check(parseCanvasGrades(text, pacificToday()), "canvas", "Didn't find any grades in that text. Copy everything on Canvas's Grades page and paste it again.");
  }

  async function chooseScreenshot(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setProgress(0);
    setStep({ at: "reading", what: "Reading your screenshot…" });
    try {
      const read = await readScreenshot(file, setProgress);
      await check(parseCanvasGrades(read, pacificToday()), "canvas", "Didn't find any grades. Try pasting the page's text instead.");
    } catch (caught) {
      setStep({ at: "choose" });
      setError(caught instanceof Error ? caught.message : "Couldn't read that picture.");
    }
  }

  async function chooseTranscript(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setStep({ at: "reading", what: "Reading your transcript…" });
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/parse-transcript", { method: "POST", body: form });
      const data = (await response.json()) as { courses?: TranscriptCourse[]; error?: string };
      if (!response.ok || !data.courses) throw new Error(data.error ?? "The transcript could not be read.");
      await check(transcriptGrades(data.courses), "transcript", "No courses were found in that transcript.");
    } catch (caught) {
      setStep({ at: "choose" });
      setError(caught instanceof Error ? caught.message : unreachable);
    }
  }

  function change(key: string, patch: Partial<ImportRow>) {
    setStep((current) => current.at !== "check" ? current : { ...current, rows: current.rows.map((row) => row.key === key ? { ...row, ...patch } : row) });
  }
  function changePercent(row: ImportRow, value: string) {
    const percent = value === "" ? null : Math.min(100, Math.max(0, Number(value)));
    if (percent !== null && !Number.isFinite(percent)) return;
    // The letter follows the percent while it's still the estimate.
    change(row.key, { percent, ...(row.estimated && percent !== null ? { letter: letterFor(percent) } : {}) });
  }

  async function save() {
    if (step.at !== "check" || saving) return;
    const badUnits = step.rows.find((row) => row.include && !(Number(row.units) >= 0.5 && Number(row.units) <= 6));
    if (badUnits) { setError(`Units for ${badUnits.code} need to be between 0.5 and 6.`); return; }
    const rows = toSaveRows(step.rows);
    setSaving(true);
    setError("");
    try {
      if (preview) {
        const added = rows.filter((row) => !row.existingId).length;
        onSaved(saveInMemory(courses, rows), savedMessage(added, rows.length - added));
        return;
      }
      const result = await saveImportedGrades(rows);
      if (!result.ok) { setError(result.error); return; }
      onSaved(result.courses, savedMessage(result.added, result.updated));
    } catch {
      setError(unreachable);
    } finally {
      setSaving(false);
    }
  }

  const ticked = step.at === "check" ? step.rows.filter((row) => row.include).length : 0;
  return <dialog ref={dialog} className="customize-dialog grade-import" aria-labelledby="grade-import-title" onClose={onClose}>
    {step.at === "choose" && <>
      <div className="dialog-heading"><h2 id="grade-import-title" tabIndex={-1}>Bring in grades</h2><button type="button" className="text-button" onClick={() => dialog.current?.close()}>Close</button></div>
      <section aria-labelledby="grade-import-canvas">
        <h3 id="grade-import-canvas">This semester, from Canvas</h3>
        <p>In Canvas, open Grades. Take a screenshot of it, or select everything on the page and copy it.</p>
        <label className="button dark grade-import-file">Choose screenshot<input type="file" accept="image/*" onChange={chooseScreenshot} /></label>
        <form onSubmit={readText}>
          <label htmlFor="grade-import-text">Or paste the page&apos;s text</label>
          <textarea id="grade-import-text" rows={4} value={text} onChange={(event) => setText(event.target.value)} spellCheck={false} />
          <button type="submit" className="button" disabled={!text.trim()}>Read text</button>
        </form>
      </section>
      <section aria-labelledby="grade-import-transcript">
        <h3 id="grade-import-transcript">Past semesters, from your transcript</h3>
        <p>Your unofficial transcript from MySJSU, as a PDF.</p>
        <label className="button grade-import-file">Choose PDF<input type="file" accept="application/pdf,.pdf" onChange={chooseTranscript} /></label>
      </section>
      {error && <p className="setup-error" role="alert">{error}</p>}
    </>}

    {step.at === "reading" && <>
      <h2 id="grade-import-title" tabIndex={-1}>Bring in grades</h2>
      <p role="status">{step.what}{progress > 0 && progress < 1 ? ` ${Math.round(progress * 100)}%` : ""}</p>
    </>}

    {step.at === "check" && <>
      <h2 id="grade-import-title" tabIndex={-1}>Check your grades</h2>
      <p>Untick anything that isn&apos;t right, or fix it here. Nothing is saved until you press Save.</p>
      <div className="grade-import-table"><table>
        <thead><tr><th>Class</th><th>Grade</th><th>Units</th><th>Change</th></tr></thead>
        <tbody>{step.rows.map((row) => <tr key={row.key} data-off={!row.include || undefined}>
          <th><label><input type="checkbox" checked={row.include} disabled={row.note === "no-grade" || row.note === "not-counted"} onChange={(event) => change(row.key, { include: event.target.checked })} />
            <span><strong>{row.code}</strong>{row.title && <small>{row.title}</small>}{step.from === "transcript" && <small>{row.season} {row.year}</small>}</span></label></th>
          <td>{row.note === "no-grade" ? <small>No grade yet</small> : row.note === "not-counted" ? <small>Not counted in GPA</small> : <div className="grade-import-grade">
            {row.percent !== null && <input type="number" min={0} max={100} step={0.01} aria-label={`Percent for ${row.code}`} value={row.percent} onChange={(event) => changePercent(row, event.target.value)} />}
            <select aria-label={`Letter for ${row.code}`} value={row.letter ?? ""} onChange={(event) => change(row.key, { letter: event.target.value || null, estimated: false })}>
              {gradeLetters.map((letter) => <option key={letter}>{letter}</option>)}
            </select>
            {row.estimated && <small>estimated</small>}{row.note === "capped" && <small>held at 100%</small>}
          </div>}</td>
          <td><input type="number" min={0.5} max={6} step={0.5} aria-label={`Units for ${row.code}`} value={row.units ?? 3} onChange={(event) => change(row.key, { units: Number(event.target.value), unitsGuessed: false })} />{row.unitsGuessed && <small>check this</small>}</td>
          <td>{!row.include ? "Not saved" : row.existingId ? `${row.previous || "No grade"} → ${shown(row.letter, row.percent)}` : "New"}</td>
        </tr>)}</tbody>
      </table></div>
      {step.rows.some((row) => row.estimated && row.include) && <p className="grade-import-note">Letters marked estimated come from the usual SJSU cutoffs. Your syllabus may differ.</p>}
      {error && <p className="setup-error" role="alert">{error}</p>}
      <div className="setup-actions">
        <button type="button" className="text-button" onClick={() => { setError(""); setStep({ at: "choose" }); }} disabled={saving}>Back</button>
        {signedIn || preview
          ? <button type="button" className="button dark" onClick={save} disabled={saving || !ticked}>{saving ? "Saving…" : `Save ${plural(ticked, "class", "classes")}`}</button>
          : <button type="button" className="button dark" onClick={() => { dialog.current?.close(); openAuth("sign-up"); }}>Sign up to save</button>}
      </div>
    </>}
  </dialog>;
}
