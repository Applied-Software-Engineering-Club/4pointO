"use client";

import { useRef, useState } from "react";
import { addUserCourse } from "@/apps/calculator-app/backend/courses/addUserCourse";
import { deleteUserCourse } from "@/apps/calculator-app/backend/courses/deleteUserCourse";
import { updateUserCourses } from "@/apps/calculator-app/backend/courses/updateUserCourses";
import type { DisplayUserCourse } from "@/apps/calculator-app/backend/courses/listUserCourses";
import type { CourseSelection } from "@/apps/calculator-app/backend/courses/userCourse";
import {
  calculateCgpa,
  calculateSemesterGpa,
  type GpaCourse,
} from "@/apps/calculator-app/backend/gpa";
import { AddCourseDialog, type AddCourseDialogHandle } from "./AddCourseDialog";
import { searchDemoCourses } from "@/utils/demo/fixtures";
import { Icon } from "@/components/dashboard/Icon";

function toGpaCourse(course: DisplayUserCourse): GpaCourse {
  return {
    id: course.id,
    courseName: course.courseName,
    units: Number(course.credits),
    season: course.season,
    year: course.year,
    letterGrade: course.letterGrade,
    percentGrade: course.percentGrade,
  };
}

function semesterIdFor(course: Pick<DisplayUserCourse, "season" | "year">) {
  return [course.season, course.year].filter(Boolean).join(" ");
}

const seasonOrder: Record<string, number> = {
  Winter: 0,
  Spring: 1,
  Summer: 2,
  Fall: 3,
};

function termRank(title: string) {
  const [season, year = ""] = title.split(" ");
  const yearNumber = /^\d{4}$/.test(year) ? Number(year) : -1;
  return yearNumber * 10 + (seasonOrder[season] ?? -1);
}

function coursesByTerm(courses: DisplayUserCourse[]) {
  const groups = new Map<string, DisplayUserCourse[]>();

  for (const course of courses) {
    const title = semesterIdFor(course) || "Unscheduled";
    const group = groups.get(title);
    if (group) {
      group.push(course);
    } else {
      groups.set(title, [course]);
    }
  }

  return [...groups.entries()]
    .map(([title, termCourses]) => ({ title, courses: termCourses }))
    .sort((a, b) => termRank(b.title) - termRank(a.title));
}

const letterGrades = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D+",
  "D",
  "D-",
  "F",
  "CR",
  "NC",
  "W",
  "WU",
  "I",
];

const creditOptions = ["1", "2", "3", "4"];
const seasons = ["Fall", "Spring", "Summer"];
const defaultYear = String(new Date().getFullYear());

type CourseField = "season" | "year" | "letterGrade" | "percentGrade";

type GpaCalculatorProps = {
  courses: DisplayUserCourse[];
  preview?: boolean;
  onCoursesChange?: (courses: DisplayUserCourse[]) => void;
  /** Opens Bring in grades, the quickest way to fill an empty list. */
  onImport?: () => void;
};

const gpaText = (gpa: number | null) => (gpa === null ? "—" : gpa.toFixed(2));
const unitsText = (units: number) => `${units} ${units === 1 ? "unit" : "units"}`;

function isYearDraft(value: string) {
  return /^\d{0,4}$/.test(value);
}

function isPercentDraft(value: string) {
  if (value === "") {
    return true;
  }

  return /^\d{1,3}(\.\d{0,2})?$/.test(value) && Number(value) <= 100;
}

export function GpaCalculator({ courses: loadedCourses, preview = false, onCoursesChange, onImport }: GpaCalculatorProps) {
  const addCourseDialogRef = useRef<AddCourseDialogHandle>(null);
  const [courses, setCourses] = useState(loadedCourses);
  const [editing, setEditing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingEdits, setSavingEdits] = useState(false);
  const deletingRef = useRef(false);
  const savingRef = useRef(false);

  async function removeCourse(id: string) {
    if (deletingRef.current) {
      return;
    }

    deletingRef.current = true;
    setDeleteError(null);
    setDeletingId(id);

    try {
      if (!preview) await deleteUserCourse(id);
      const remaining = courses.filter((course) => course.id !== id);
      setCourses(remaining);
      onCoursesChange?.(remaining);
    } catch {
      setDeleteError("Couldn't remove this course. Try again.");
    } finally {
      deletingRef.current = false;
      setDeletingId(null);
    }
  }

  function updateCourse(id: string, field: CourseField, value: string) {
    if (field === "percentGrade" && !isPercentDraft(value)) {
      return;
    }

    if (field === "year" && !isYearDraft(value)) {
      return;
    }

    setCourses((current) =>
      current.map((course) =>
        course.id === id ? { ...course, [field]: value } : course,
      ),
    );
  }

  function updateCredits(id: string, value: string) {
    if (!editing || !creditOptions.includes(value)) {
      return;
    }

    setCourses((current) =>
      current.map((course) =>
        course.id === id ? { ...course, credits: value } : course,
      ),
    );
  }

  async function toggleEditing() {
    if (!editing) {
      setSaveError(null);
      setEditing(true);
      return;
    }

    if (savingRef.current) {
      return;
    }

    savingRef.current = true;
    setSavingEdits(true);
    setSaveError(null);

    try {
      const saved = preview ? courses : await updateUserCourses(courses);
      setCourses(saved);
      onCoursesChange?.(saved);
      setEditing(false);
    } catch {
      setSaveError("Couldn't save these changes. Try again.");
    } finally {
      savingRef.current = false;
      setSavingEdits(false);
    }
  }

  async function appendCourse(course: CourseSelection) {
    if (preview) {
      if (courses.some((existing) => existing.courseName === course.courseName.trim())) {
        throw new Error("This course is already in your list.");
      }
      const next = [...courses, {
        id: `demo-local-${crypto.randomUUID()}`, courseName: course.courseName.trim(),
        season: "Fall", year: defaultYear, letterGrade: "", percentGrade: "", credits: String(course.units ?? 3),
      }];
      setCourses(next);
      onCoursesChange?.(next);
      return;
    }
    const saved = await addUserCourse({
      ...course,
      season: "Fall",
      year: defaultYear,
    });

    if (saved.duplicate) {
      throw new Error("This course is already in your list.");
    }

    const next = [
      ...courses,
      {
        id: saved.course.id,
        courseName: course.courseName.trim(),
        season: "Fall",
        year: defaultYear,
        letterGrade: "",
        percentGrade: "",
        credits: saved.course.units,
      },
    ];
    setCourses(next);
    onCoursesChange?.(next);
  }

  const termSections = coursesByTerm(courses);
  const semesterId = termSections[0]?.title ?? `Fall ${defaultYear}`;
  const gpaCourses = courses.map(toGpaCourse);
  const semesterResult = calculateSemesterGpa(gpaCourses, semesterId);
  const cgpaResult = calculateCgpa(gpaCourses);

  return (
    <section className="grades-page" aria-label="Course grades">
      {/* One plain number; overall joins it only once there's more than this semester. */}
      <div className="gpa-pair">
        <div className="gpa-stat"><span>{semesterId} GPA</span><strong>{gpaText(semesterResult.gpa)}</strong><small>{unitsText(semesterResult.units)}</small></div>
        {cgpaResult.units !== semesterResult.units && <div className="gpa-stat"><span>Overall GPA</span><strong>{gpaText(cgpaResult.gpa)}</strong><small>{unitsText(cgpaResult.units)}</small></div>}
      </div>
      <div className="grades-heading">
        <h2>Your classes</h2>
        <div className="grades-actions">
          <button type="button" className="button" aria-pressed={editing} disabled={savingEdits} onClick={toggleEditing}>
            {savingEdits ? "Saving…" : editing ? "Done" : "Edit"}
          </button>
          <button type="button" className="button" onClick={() => addCourseDialogRef.current?.open()}>Add class</button>
        </div>
      </div>
      {termSections.map((section) => (
        <section key={section.title} className="grade-term" aria-label={section.title}>
          <h2>{section.title}</h2>
          <ul className={`grade-rows ${editing ? "is-editing" : ""}`}>
            {section.courses.map((course) => (
              <li key={course.id} className="grade-row">
                <strong className="grade-course">{course.courseName}</strong>
                {editing ? <>
                  <span className="grade-edit-term">
                    <select aria-label={`Season for ${course.courseName}`} value={course.season} onChange={(event) => updateCourse(course.id, "season", event.target.value)}>
                      {seasons.map((season) => <option key={season} value={season}>{season}</option>)}
                    </select>
                    <input aria-label={`Year for ${course.courseName}`} inputMode="numeric" value={course.year} placeholder="Year" onChange={(event) => updateCourse(course.id, "year", event.target.value)} />
                  </span>
                  <select aria-label={`Letter grade for ${course.courseName}`} value={course.letterGrade} onChange={(event) => updateCourse(course.id, "letterGrade", event.target.value)}>
                    <option value="">—</option>
                    {letterGrades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                  </select>
                  <span className="grade-edit-percent">
                    <input aria-label={`Percent grade for ${course.courseName}`} inputMode="decimal" value={course.percentGrade} placeholder="—" onChange={(event) => updateCourse(course.id, "percentGrade", event.target.value)} />%
                  </span>
                  <select aria-label={`Credits for ${course.courseName}`} value={course.credits} onChange={(event) => updateCredits(course.id, event.target.value)}>
                    <option value="">—</option>
                    {creditOptions.map((credit) => <option key={credit} value={credit}>{credit} {credit === "1" ? "unit" : "units"}</option>)}
                  </select>
                  <button type="button" className="grade-remove" aria-label={`Remove ${course.courseName}`} disabled={deletingId === course.id} onClick={() => removeCourse(course.id)}>×</button>
                </> : <>
                  <span className="grade-letter">{course.letterGrade || "—"}</span>
                  <span className="grade-percent">{course.percentGrade ? `${course.percentGrade}%` : ""}</span>
                  <span className="grade-units">{course.credits ? unitsText(Number(course.credits)) : ""}</span>
                </>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!courses.length ? <div className="grades-empty"><p>No classes yet. Bring in your grades from Canvas or your transcript, or add a class.</p>{onImport ? <button type="button" className="button dark" onClick={onImport}><Icon name="import" />Bring in grades</button> : null}</div> : null}
      {saveError ? <p className="grades-error" role="alert">{saveError}</p> : null}
      {deleteError ? <p className="grades-error" role="alert">{deleteError}</p> : null}
      {preview ? <p className="grades-demo">Sample grades · Changes reset when you leave this page.</p> : null}
      <AddCourseDialog ref={addCourseDialogRef} onAdd={appendCourse} search={preview ? searchDemoCourses : undefined} />
    </section>
  );
}
