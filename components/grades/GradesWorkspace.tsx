"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { DisplayUserCourse } from "@/apps/calculator-app/backend/courses/listUserCourses";
import { GpaCalculator } from "@/apps/calculator-app/frontend";
import { calculateCgpa, calculateSemesterGpa } from "@/apps/calculator-app/backend/gpa";
import { updateUserCourses } from "@/apps/calculator-app/backend/courses/updateUserCourses";
import { useLocalPreference } from "../dashboard/useLocalPreference";
import { Icon } from "../dashboard/Icon";
import { GradeImport } from "./GradeImport";
import { GradeCalc } from "@/apps/grade-calc/frontend";
import { SampleCourses } from "@/apps/syllabus-tracker/frontend/source";
import type { SampleVisit } from "@/utils/demo/visit";
import { SampleBanner } from "../os/SampleBanner";
import { ToolHeader } from "../os/ToolHeader";

const scale: Record<string, number> = { "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, "D-": .7, F: 0 };
const excluded = ["I", "CR", "NC", "W", "WU"];
type Scenario = { id: string; name: string; grades: Record<string, string> };
type Tab = "grades" | "what-if" | "calculator";
const asTab = (value: string | null): Tab => (value === "what-if" || value === "calculator" ? value : "grades");
const noScenarios: Scenario[] = [];
function isScenarios(value: unknown): value is Scenario[] { return Array.isArray(value) && value.every((s) => s && typeof s.id === "string" && typeof s.name === "string" && s.grades && typeof s.grades === "object" && Object.values(s.grades).every((g) => typeof g === "string" && (g in scale || excluded.includes(g)))); }
function gpa(courses: DisplayUserCourse[]) { return courses.map((c) => ({ ...c, units: Number(c.credits) })); }
const metric = (value: number | null) => value === null ? "—" : value.toFixed(2);

/**
 * The Grades app: your grades, What if for trying other grades before they're real, and the
 * calculator for one class's grade from its scores. Bring in grades (from Canvas or a transcript)
 * sits beside them.
 */
export function GradesWorkspace({ courses: initial, sample, signedIn = false }: { courses: DisplayUserCourse[]; sample?: SampleVisit; signedIn?: boolean }) {
  // The sample student's grades: nothing here is saved anywhere but this browser.
  const preview = Boolean(sample);
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(asTab(params.get("tab")));
  // The desktop's empty GPA card links here with ?import=1 to open Bring in grades straight away.
  const [importing, setImporting] = useState(params.has("import"));
  const [imported, setImported] = useState({ version: 0, message: "" });
  const [courses, setCourses] = useState(initial);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [name, setName] = useState("Scenario 1");
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [scenarios, setScenarios] = useLocalPreference(`${sample?.namespace.replace(/\.v1$/, "") ?? "4pointo.personal"}.scenarios.v1`, noScenarios, isScenarios);
  const terms = [...new Set(courses.map((c) => `${c.season} ${c.year}`))];
  const [term, setTerm] = useState(terms[0] ?? "Fall 2026");
  const visible = courses.filter((c) => `${c.season} ${c.year}` === term);
  const projected = courses.map((c) => changes[c.id] !== undefined ? { ...c, letterGrade: changes[c.id], percentGrade: "" } : c);
  const savedSemester = calculateSemesterGpa(gpa(courses), term);
  const scenarioSemester = calculateSemesterGpa(gpa(projected), term);
  const savedOverall = calculateCgpa(gpa(courses));
  const scenarioOverall = calculateCgpa(gpa(projected));
  const changed = Object.keys(changes).length > 0;
  function reset() { setChanges({}); setSelected(null); setStatus("Back to your saved grades."); }
  function fresh() { setChanges({}); setSelected(null); setName(`Scenario ${scenarios.length + 1}`); setStatus(""); }
  function save() { const scenario = { id: selected ?? crypto.randomUUID(), name: name.trim() || "Untitled scenario", grades: changes }; setScenarios([...scenarios.filter((s) => s.id !== scenario.id), scenario]); setSelected(scenario.id); setStatus("Scenario saved on this device."); }
  function load(scenario: Scenario) { setSelected(scenario.id); setName(scenario.name); setChanges(scenario.grades); setStatus(""); }
  function savedImport(saved: DisplayUserCourse[], message: string) {
    setCourses(saved);
    setImported(({ version }) => ({ version: version + 1, message }));
    setImporting(false);
    setTab("grades");
  }
  async function apply() { if (saving) return; setSaving(true); try { const saved = preview ? projected : await updateUserCourses(projected); setCourses(saved); setChanges({}); setStatus(preview ? "Applied for this visit." : "Your grades are updated."); } catch { setStatus("Couldn’t apply these grades. Your scenario is still here; try again."); } finally { setSaving(false); } }
  // Overall only joins once there's more than this semester; until then it's the same number twice.
  const cards = [
    { title: `${term} GPA`, saved: savedSemester, next: scenarioSemester },
    ...(savedOverall.units !== savedSemester.units ? [{ title: "Overall GPA", saved: savedOverall, next: scenarioOverall }] : []),
  ];
  return <main className="grades-app">
    {sample && !sample.preview && <SampleBanner />}
    <ToolHeader title="Grades" purpose="Your GPA, what-if grades and the grade calculator."
      action={<button type="button" className="button dark pane-primary grades-import-button" onClick={() => setImporting(true)}><Icon name="import" />Bring in grades</button>}>
      <nav className="tabs" aria-label="Grades views">
        <button aria-pressed={tab === "grades"} onClick={() => setTab("grades")}>Grades</button>
        <button aria-pressed={tab === "what-if"} onClick={() => setTab("what-if")}>What if</button>
        <button aria-pressed={tab === "calculator"} onClick={() => setTab("calculator")}>Calculator</button>
      </nav>
    </ToolHeader>
    <p className="grades-import-status" role="status">{imported.message}</p>
    {importing && <GradeImport courses={courses} preview={preview} signedIn={signedIn} onSaved={savedImport} onClose={() => setImporting(false)} />}
    {tab === "calculator" ? <section className="grades-calculator" aria-label="Grade calculator">{sample ? <SampleCourses namespace={sample.namespace} today={sample.today}><GradeCalc embedded /></SampleCourses> : <GradeCalc embedded />}</section>
      : tab === "grades" ? <GpaCalculator key={imported.version} courses={courses} preview={preview} onCoursesChange={setCourses} onImport={() => setImporting(true)} /> : <>
      <div className="grades-heading">
        <div><h2>What if</h2><p>Try other grades for {term}. Nothing changes until you apply them.</p></div>
        <div className="grades-actions">{terms.length > 1 && <label className="term-select"><span className="sr-only">Semester</span><select value={term} onChange={(e) => setTerm(e.target.value)}>{terms.map((t) => <option key={t}>{t}</option>)}</select></label>}{changed && <button className="text-button" onClick={reset}>Reset</button>}<button className="button dark" onClick={save} disabled={!changed}>Save scenario</button></div>
      </div>
      <div className="gpa-comparison">{cards.map((item) => <section key={item.title} className="gpa-summary">
        <h2>{item.title}</h2>
        <div className="comparison-numbers"><span aria-label={`Now ${metric(item.saved.gpa)}`}>{metric(item.saved.gpa)}</span><b aria-hidden="true">→</b><strong aria-label={`What if ${metric(item.next.gpa)}`}>{metric(item.next.gpa)}</strong>{changed && item.saved.gpa !== null && item.next.gpa !== null && <small>{item.next.gpa - item.saved.gpa >= 0 ? "+" : ""}{(item.next.gpa - item.saved.gpa).toFixed(2)}</small>}</div>
        <div className="gpa-scale-track" aria-hidden="true"><i style={{ width: `${(item.next.gpa ?? 0) / 4 * 100}%` }} /></div>
      </section>)}</div>
      {scenarios.length > 0 && <div className="scenario-chips" role="group" aria-label="Saved scenarios">{scenarios.map((s) => <button key={s.id} aria-pressed={selected === s.id} onClick={() => load(s)}>{s.name}</button>)}<button className="text-button" onClick={fresh}>+ New</button></div>}
      <section className="scenario-editor" aria-label="Scenario grades">
        <table className="scenario-table">
          <thead><tr><th>Class</th><th>Units</th><th>Now</th><th>What if</th></tr></thead>
          <tbody>{visible.map((course) => { const grade = changes[course.id] ?? course.letterGrade; return <tr key={course.id} className={changes[course.id] !== undefined && changes[course.id] !== course.letterGrade ? "is-changed" : ""}>
            <th>{course.courseName}</th><td>{course.credits}</td><td>{course.letterGrade || "—"}</td>
            <td><select aria-label={`What if grade for ${course.courseName}`} value={grade} onChange={(e) => setChanges({ ...changes, [course.id]: e.target.value })}><option value="">No grade</option>{Object.keys(scale).map((g) => <option key={g} value={g}>{g}</option>)}<optgroup label="Not counted in GPA">{excluded.map((g) => <option key={g} value={g}>{g}</option>)}</optgroup></select></td>
          </tr>; })}</tbody>
        </table>
        {!visible.length && <p className="grades-empty">Add classes in Grades to try a scenario.</p>}
        <div className="scenario-foot">
          {changed ? <label className="scenario-name"><span className="sr-only">Scenario name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="Name this scenario" /></label> : <p>Pick a grade under What if to see how it moves your GPA.</p>}
          <button className="button dark" onClick={apply} disabled={saving || !changed}>{saving ? "Applying…" : "Apply to my grades"}</button>
        </div>
        <p className="scenario-status" role="status">{status}</p>
      </section>
      {preview && <p className="grades-demo">Sample grades · Scenarios stay on this device.</p>}
    </>}
  </main>;
}
