"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { DashboardCourse } from "./model";
import { courseKey, gradingKey, isGradingStore, neededOnFinal, typicalCutoffs, type GradingStore } from "./finals";
import { Icon } from "./Icon";
import { useLocalPreference } from "./useLocalPreference";
import { chooseSyllabusEvent } from "../os/SyllabusDrop";

const emptyStore: GradingStore = {};
const article = (letter: string) => (/^[AF]/.test(letter) ? "an" : "a");

/** `sampleWeights`: the sample student's final weights by course key, used until the visitor enters their own. */
export function FinalsWidget({ courses, sampleWeights }: { courses: DashboardCourse[]; sampleWeights?: Record<string, number> }) {
  const [store, setStore] = useLocalPreference(gradingKey, emptyStore, isGradingStore);
  const [picked, setPicked] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const graded = courses.filter((course) => course.percent !== null);
  const course = graded.find((item) => item.id === picked) ?? graded.find((item) => store[courseKey(item.code)]?.finalWeight ?? sampleWeights?.[courseKey(item.code)]) ?? graded[0];

  const heading = <div className="card-heading"><h2>Finals <span className="info-tip" tabIndex={0} role="img" aria-label="Assumes your current grade covers everything but the final" title="Assumes your current grade covers everything but the final">i</span></h2><Link href="/gpa-calc" className="card-link">Grades<Icon name="arrow" /></Link></div>;
  if (!course) return <>{heading}<div className="empty-state"><p>Add your current course grades to see what you need on each final.</p><Link href="/gpa-calc" className="card-link">Open Grades<Icon name="arrow" /></Link></div></>;

  const key = courseKey(course.code);
  const entry = store[key] ?? (sampleWeights?.[key] ? { grading: [], cutoffs: [], finalWeight: sampleWeights[key] } : undefined);
  const weight = entry?.finalWeight ?? null;
  const fromSyllabus = Boolean(entry?.cutoffs.length);
  const cutoffs = fromSyllabus ? entry!.cutoffs : typicalCutoffs;
  const current = course.percent!;
  const options = cutoffs.map((cutoff) => ({ ...cutoff, needed: weight ? neededOnFinal(current, weight, cutoff.min) : Infinity }));
  const best = Math.max(0, options.findIndex((option) => option.needed <= 100));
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
    {graded.length > 1 && <div className="finals-courses" role="group" aria-label="Course">{graded.slice(0, 6).map((item) => <button type="button" key={item.id} aria-pressed={item.id === course.id} onClick={() => { setPicked(item.id); setTarget(null); setEditing(false); }}>{item.code}</button>)}</div>}
    {weight && !editing ? <>
      <div className="finals-answer" aria-live="polite">
        <strong className={selected.needed > 100 ? "is-out" : selected.needed <= 0 ? "is-safe" : ""}>{selected.needed > 100 ? "100%+" : `${Math.max(0, Math.ceil(selected.needed))}%`}</strong>
        <span>{selected.needed > 100 ? `${article(selected.letter)} ${selected.letter} isn’t reachable on the final alone` : selected.needed <= 0 ? `You keep ${article(selected.letter)} ${selected.letter} even with a 0` : `needed on the final for ${article(selected.letter)} ${selected.letter}`}</span>
      </div>
      <div className="finals-targets" role="group" aria-label="Target grade">{shown.map((option) => <button type="button" key={option.letter} aria-pressed={option.letter === selected.letter} onClick={() => setTarget(option.letter)}>
        <b>{option.letter}</b><small>{option.needed > 100 ? "—" : option.needed <= 0 ? "safe" : `${Math.ceil(option.needed)}%`}</small>
      </button>)}</div>
      <p className="finals-basis">Now {current}% · final is {weight}% of the grade <button type="button" className="text-button" onClick={() => setEditing(true)}>Edit</button></p>
    </> : <div className="finals-setup">
      <p>Now {current}% in {course.code}. Drop the syllabus on the desktop, or enter the final’s weight.</p>
      {weightForm}
      {!weight && <button type="button" className="text-button finals-choose" onClick={() => window.dispatchEvent(new Event(chooseSyllabusEvent))}>Choose a syllabus PDF</button>}
    </div>}
    {!fromSyllabus && <p className="metadata">Typical cutoffs · check your syllabus</p>}
  </>;
}
