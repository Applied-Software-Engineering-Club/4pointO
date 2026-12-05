"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { DisplayUserCourse } from "@/apps/calculator-app/backend/courses/listUserCourses";
import { GpaCalculator } from "@/apps/calculator-app/frontend";
import { calculateCgpa, calculateSemesterGpa } from "@/apps/calculator-app/backend/gpa";
import { updateUserCourses } from "@/apps/calculator-app/backend/courses/updateUserCourses";
import { useLocalPreference } from "../dashboard/useLocalPreference";
import { Icon } from "../dashboard/Icon";
import { GradeImport } from "./GradeImport";
const scale: Record<string, number> = { "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, "D-": .7, F: 0 };
const excluded = ["I", "CR", "NC", "W", "WU"];
type Scenario = { id: string; name: string; grades: Record<string, string> };
const noScenarios: Scenario[] = [];
function isScenarios(value: unknown): value is Scenario[] { return Array.isArray(value) && value.every((s) => s && typeof s.id === "string" && typeof s.name === "string" && s.grades && typeof s.grades === "object" && Object.values(s.grades).every((g) => typeof g === "string" && (g in scale || excluded.includes(g)))); }
function gpa(courses: DisplayUserCourse[]) { return courses.map((c) => ({ ...c, units: Number(c.credits) })); }
const metric = (value: number | null) => value === null ? "—" : value.toFixed(2);
export function GradesWorkspace({ courses: initial, preview = false, signedIn = false }: { courses: DisplayUserCourse[]; preview?: boolean; signedIn?: boolean }) {
  const [tab, setTab] = useState("scenarios");
  // The desktop's empty GPA card links here with ?import=1 to open Bring in grades straight away.
  const params = useSearchParams();
  const [importing, setImporting] = useState(params.has("import"));
  const [imported, setImported] = useState({ version: 0, message: "" });
  const [courses, setCourses] = useState(initial);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [name, setName] = useState("Scenario 1");
  const [selected, setSelected] = useState<string | null>(null);
  const [activeCourse, setActiveCourse] = useState(initial[0]?.id ?? "");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [scenarios, setScenarios] = useLocalPreference(`4pointo.${preview ? "demo" : "personal"}.scenarios.v1`, noScenarios, isScenarios);
  const terms = [...new Set(courses.map((c) => `${c.season} ${c.year}`))];
  const [term, setTerm] = useState(terms[0] ?? "Fall 2026");
  const visible = courses.filter((c) => `${c.season} ${c.year}` === term);
  const projected = courses.map((c) => changes[c.id] !== undefined ? { ...c, letterGrade: changes[c.id], percentGrade: "" } : c);
  const savedSemester = calculateSemesterGpa(gpa(courses), term);
  const scenarioSemester = calculateSemesterGpa(gpa(projected), term);
  const savedOverall = calculateCgpa(gpa(courses));
  const scenarioOverall = calculateCgpa(gpa(projected));
  const active = courses.find((c) => c.id === activeCourse);
  const activeGrade = changes[activeCourse] ?? active?.letterGrade;
  function reset() { setChanges({}); setSelected(null); setStatus("Scenario reset. Your saved grades are unchanged."); }
  function save() { const scenario = { id: selected ?? crypto.randomUUID(), name: name.trim() || "Untitled scenario", grades: changes }; setScenarios([...scenarios.filter((s) => s.id !== scenario.id), scenario]); setSelected(scenario.id); setStatus("Scenario saved on this device."); }
  function savedImport(saved: DisplayUserCourse[], message: string) {
    setCourses(saved);
    setImported(({ version }) => ({ version: version + 1, message }));
    setImporting(false);
    setTab("grades");
  }
  async function apply() { if (saving) return; setSaving(true); try { const saved = preview ? projected : await updateUserCourses(projected); setCourses(saved); setChanges({}); setStatus(preview ? "Applied to this demo’s planning grades for this visit." : "Planning grades updated. Review imported records separately."); } catch { setStatus("Couldn’t apply these planning grades. Your scenario is still here; try again."); } finally { setSaving(false); } }
  return <main className="grades-workspace">
    <div className="grades-toolbar"><nav aria-label="Grades views"><button aria-pressed={tab === "grades"} onClick={() => setTab("grades")}>Grades</button><Link href="/course-planner">Transcript import <Icon name="arrow" /></Link><button aria-pressed={tab === "scenarios"} onClick={() => setTab("scenarios")}>What-if scenarios</button></nav><button type="button" className="button grades-import-button" onClick={() => setImporting(true)}>Bring in grades</button><label className="term-select"><span className="sr-only">Semester</span><select value={term} onChange={(e) => setTerm(e.target.value)}>{(terms.length ? terms : [term]).map((t) => <option key={t}>{t}</option>)}</select></label></div>
    <p className="grades-import-status" role="status">{imported.message}</p>
    {importing && <GradeImport courses={courses} preview={preview} signedIn={signedIn} onSaved={savedImport} onClose={() => setImporting(false)} />}
    {tab === "grades" ? <GpaCalculator key={imported.version} courses={courses} preview={preview} onCoursesChange={setCourses} /> : <>
      <div className="grades-heading"><div><h1>Grade scenarios</h1><p>{term} · Saved grades stay the same until you apply a scenario.</p></div><div className="greeting-actions"><button className="button" onClick={reset}>Reset changes</button><button className="button dark" onClick={save}>Save scenario</button></div></div>
      {preview && <p className="grades-demo">Sample academic record · Scenarios are saved only on this device.</p>}
      <div className="gpa-comparison">{[{ title: "Semester GPA", saved: savedSemester, next: scenarioSemester, color: "yellow" }, { title: "Overall CGPA", saved: savedOverall, next: scenarioOverall, color: "green" }].map((item) => <section key={item.title} className={`gpa-summary summary-${item.color}`}><h2>{item.title} <span>· saved → scenario</span></h2><div className="comparison-numbers"><span>{metric(item.saved.gpa)}</span><b>→</b><strong>{metric(item.next.gpa)}</strong>{item.saved.gpa !== null && item.next.gpa !== null && <small>{item.next.gpa - item.saved.gpa >= 0 ? "+" : ""}{(item.next.gpa - item.saved.gpa).toFixed(2)}</small>}</div><p>{((item.next.gpa ?? 0) * item.next.units).toFixed(1)} quality points / {item.next.units} GPA units</p><div className="gpa-scale-track"><i style={{ width: `${(item.next.gpa ?? 0) / 4 * 100}%` }} /></div><div className="scale-endpoints"><span>0.00</span><span>Unit-weighted · 0.00–4.00 scale</span><span>4.00</span></div></section>)}</div>
      <div className="scenario-layout"><aside className="possibilities"><div className="card-heading"><h2>Scenarios</h2><span className="metadata">{scenarios.length} saved</span></div>{scenarios.map((s) => <button key={s.id} className={`scenario-card ${selected === s.id ? "selected" : ""}`} onClick={() => { setSelected(s.id); setName(s.name); setChanges(s.grades); setStatus("Saved scenario loaded."); }}><small>{selected === s.id ? "● Selected" : "Saved scenario"}</small><strong>{s.name}</strong><span>{Object.keys(s.grades).length} grade changes ↗</span></button>)}<button className="new-scenario" onClick={() => { reset(); setName("New scenario"); }}>+ New scenario</button></aside>
      <section className="scenario-editor" aria-label="Scenario grades"><label className="scenario-name">Scenario name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label><div className="scenario-table-wrap"><table className="scenario-table"><thead><tr><th>{term}</th><th>Units</th><th>Saved</th><th>Scenario</th><th>Q. pts</th></tr></thead><tbody>{visible.map((course) => { const grade = changes[course.id] ?? course.letterGrade; return <tr key={course.id} className={activeCourse === course.id ? "active-row" : ""}><th><button onClick={() => setActiveCourse(course.id)}>{course.courseName}</button></th><td>{course.credits}</td><td>{course.letterGrade || "—"}<small>{scale[course.letterGrade]?.toFixed(1) ?? "Excluded"} pts</small></td><td><select aria-label={`Scenario grade for ${course.courseName}`} value={grade} onFocus={() => setActiveCourse(course.id)} onChange={(e) => { setActiveCourse(course.id); setChanges({ ...changes, [course.id]: e.target.value }); }}><option value="">No grade</option>{[...Object.keys(scale), ...excluded].map((g) => <option key={g} value={g}>{g}{g in scale ? ` · ${scale[g].toFixed(1)}` : " · Excluded"}</option>)}</select></td><td>{grade in scale ? (scale[grade] * Number(course.credits)).toFixed(1) : "—"}</td></tr>; })}</tbody><tfoot><tr><td colSpan={5}>{visible.length ? `${scenarioSemester.units} GPA units · ${((scenarioSemester.gpa ?? 0) * scenarioSemester.units).toFixed(1)} quality points` : "Add courses in Grades & GPA to explore a scenario."}</td></tr></tfoot></table></div><div className="apply-planning"><div><strong>✓ Your saved record is still {metric(savedSemester.gpa)} / {metric(savedOverall.gpa)}</strong><p>Apply updates the planning grades in your course list.</p></div><button className="button blue-button" onClick={apply} disabled={saving || !Object.keys(changes).length}>{saving ? "Applying…" : "Apply to planning grades"}</button></div><p className="scenario-status" role="status">{status}</p></section>
      <aside className="grade-scale"><div className="grade-scale-header"><small>{active?.courseName ?? "Select a course"} · SCENARIO GRADE</small><h2>{activeGrade || "—"} · {activeGrade && activeGrade in scale ? `${scale[activeGrade].toFixed(1)} points` : "Not counted"}</h2></div><div className="grade-scale-body"><div className="card-heading"><strong>SJSU grade scale</strong><span>A+ is 4.0</span></div><div className="grade-buttons">{Object.entries(scale).map(([grade, points]) => <button key={grade} disabled={!active} aria-pressed={activeGrade === grade} onClick={() => setChanges({ ...changes, [activeCourse]: grade })}>{grade}<span>{points.toFixed(1)}</span></button>)}</div><h3>Not counted in GPA</h3><div className="excluded-grades">{excluded.map((g) => <span key={g}>{g}</span>)}</div><p>Excluded units are tracked separately. Check repeats, forgiveness, and transfer rules before relying on a projection.</p></div></aside></div>
      <footer className="grades-footnote">Unit-weighted GPA = Σ(units × grade points) / Σ(GPA-eligible units) · Range 0.00–4.00</footer>
    </>}
  </main>;
}
