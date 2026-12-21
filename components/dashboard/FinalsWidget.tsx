"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { DashboardCourse } from "./model";
import { asNeed, courseKey, gradingKey, isGradingStore, needLabel, needLine, neededOnFinal, typicalCutoffs, type GradingStore } from "./finals";
import { Icon } from "./Icon";
import { ShareFinal } from "./ShareFinal";
import { useLocalPreference } from "./useLocalPreference";
import { chooseSyllabusEvent } from "../os/SyllabusDrop";

const emptyStore: GradingStore = {};

/**
 * `sampleWeights`: the sample student's final weights by course key, used until the visitor enters their own.
 * `sharing`: off for visitors, since the sample student's result is made up.
 */
export function FinalsWidget({ courses, sampleWeights, sharing = false }: { courses: DashboardCourse[]; sampleWeights?: Record<string, number>; sharing?: boolean }) {
  const [store, setStore] = useLocalPreference(gradingKey, emptyStore, isGradingStore);
  const [picked, setPicked] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const graded = courses.filter((course) => course.percent !== null);
  const course = graded.find((item) => item.id === picked) ?? graded.find((item) => store[courseKey(item.code)]?.finalWeight ?? sampleWeights?.[courseKey(item.code)]) ?? graded[0];

  const heading = <div className="card-heading"><h2>Finals</h2><Link href="/gpa-calc" className="card-link">Grades<Icon name="arrow" /></Link></div>;
  if (!course) return <>{heading}<div className="empty-state"><p>Add your current course grades to see what you need on each final.</p><Link href="/gpa-calc" className="card-link">Open Grades<Icon name="arrow" /></Link></div></>;

  const key = courseKey(course.code);
  const entry = store[key] ?? (sampleWeights?.[key] ? { grading: [], cutoffs: [], finalWeight: sampleWeights[key] } : undefined);
  const weight = entry?.finalWeight ?? null;
  const fromSyllabus = Boolean(entry?.cutoffs.length);
  const cutoffs = fromSyllabus ? entry!.cutoffs : typicalCutoffs;
  const current = course.percent!;
  const options = cutoffs.map((cutoff) => ({ ...cutoff, need: asNeed(weight ? neededOnFinal(current, weight, cutoff.min) : Infinity) }));
  const best = Math.max(0, options.findIndex((option) => option.need !== "out"));
  // The best reachable letter, one stretch goal above it, and a couple of safety nets below.
  const shown = options.slice(Math.max(0, best - 1), Math.max(0, best - 1) + 4);
  const selected = shown.find((option) => option.letter === target) ?? options[best];

  function saveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(new FormData(event.currentTarget).get("weight"));
    if (!Number.isFinite(value) || value <= 0 || value > 100) return;
    setStore({ ...store, [key]: { grading: entry?.grading ?? [], cutoffs: entry?.cutoffs ?? [], finalWeight: value } });
    setEditing(false);
  }
  const weightForm = <form className="finals-weight" onSubmit={saveWeight}>
    <label htmlFor={`final-weight-${key}`}>Final is worth</label>
    <input id={`final-weight-${key}`} name="weight" type="number" inputMode="decimal" min={1} max={100} step="any" defaultValue={weight ?? ""} required autoFocus={editing} />
    <span>%</span><button type="submit" className="text-button">Save</button>
  </form>;

  return <>
    {heading}
    {graded.length > 1 && <div className="finals-courses tabs" role="group" aria-label="Course">{graded.slice(0, 6).map((item) => <button type="button" key={item.id} aria-pressed={item.id === course.id} onClick={() => { setPicked(item.id); setTarget(null); setEditing(false); }}>{item.code}</button>)}</div>}
    {weight && !editing ? <>
      <div className="finals-answer" aria-live="polite">
        <strong className={typeof selected.need === "string" ? `is-${selected.need}` : ""}>{needLabel(selected.need)}</strong>
        <span>{needLine(selected.need, selected.letter)}</span>
      </div>
      <div className="finals-targets" role="group" aria-label="Target grade">{shown.map((option) => <button type="button" key={option.letter} aria-pressed={option.letter === selected.letter} onClick={() => setTarget(option.letter)}>
        <b>{option.letter}</b><small>{option.need === "out" ? "—" : option.need === "safe" ? "safe" : `${option.need}%`}</small>
      </button>)}</div>
      <div className="finals-foot"><p className="finals-basis">Now {current}% · final is {weight}% of the grade <button type="button" className="text-button" onClick={() => setEditing(true)}>Edit</button></p>{sharing && <ShareFinal need={selected.need} letter={selected.letter} code={course.code} />}</div>
    </> : <div className="finals-setup">
      <p>Now {current}% in {course.code}. Drop the syllabus on the desktop, or enter the final’s weight.</p>
      {weightForm}
      {!weight && <button type="button" className="text-button finals-choose" onClick={() => window.dispatchEvent(new Event(chooseSyllabusEvent))}>Choose a syllabus PDF</button>}
    </div>}
    <p className="card-note">Assumes your grade so far covers everything but the final.{!fromSyllabus && " Cutoffs are the usual ones; check your syllabus."}</p>
  </>;
}
