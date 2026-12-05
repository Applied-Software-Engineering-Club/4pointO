import type { DisplayUserCourse } from "../courses/listUserCourses";
import type { TranscriptCourse } from "../../../course-planner/backend/parseTranscript";
import { canvasCourseName } from "../../../syllabus-tracker/backend/canvas/feed";
import type { FoundGrade } from "./canvasGrades";

/** A found grade, matched to the student's classes in Grades, as the check-before-saving list shows it. */
export type ImportRow = FoundGrade & {
  key: string;
  /** The Grades row this updates, or null for a new class. */
  existingId: string | null;
  /** What that row had before, like "B+ · 88%", or "" when new or ungraded. */
  previous: string;
  include: boolean;
  /** True when the units are a guess of 3 for the student to check. */
  unitsGuessed: boolean;
  catalogId: string | null;
};

export type CatalogUnits = Record<string, { id: string; units: number | null }>;

/** The letters the Grades table holds. Anything else on a transcript (P, IP, RP…) isn't counted. */
export const gradeLetters = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F", "CR", "NC", "W", "WU", "I"];
const guessedUnits = 3;

const compact = (code: string) => code.toUpperCase().replace(/\s+/g, "");
const validUnits = (value: unknown) => { const units = Number(value); return value !== "" && units >= 0.5 && units <= 6 ? units : null; };

/** Past courses from a transcript, as final grades with their units. */
export function transcriptGrades(courses: TranscriptCourse[]): FoundGrade[] {
  return courses.map((course) => {
    const letter = course.letterGrade.trim().toUpperCase();
    const counted = gradeLetters.includes(letter);
    return {
      code: course.code, title: course.title, season: course.season, year: course.year,
      percent: null, letter: counted ? letter : null, estimated: false, units: validUnits(course.units),
      note: !letter ? "no-grade" : counted ? "" : "not-counted",
    };
  });
}

/**
 * Pairs each found grade with the class it belongs to in Grades: the same course code in the
 * same semester. Units come from the transcript, then the class, then the catalog, else a guess.
 */
export function matchGrades(found: FoundGrade[], existing: DisplayUserCourse[], catalog: CatalogUnits): ImportRow[] {
  const codeOf = (course: DisplayUserCourse) => compact(canvasCourseName(course.courseName).code);
  return found.map((grade) => {
    const match = existing.find((course) => course.season === grade.season && course.year === grade.year && codeOf(course) === compact(grade.code));
    const listed = catalog[grade.code];
    const units = grade.units ?? validUnits(match?.credits ?? "") ?? listed?.units ?? null;
    const previous = match ? [match.letterGrade, match.percentGrade ? `${match.percentGrade}%` : ""].filter(Boolean).join(" · ") : "";
    return {
      ...grade,
      key: `${grade.season}-${grade.year}-${grade.code}`,
      existingId: match?.id ?? null,
      previous,
      include: grade.note !== "no-grade" && grade.note !== "not-counted",
      units: units ?? guessedUnits,
      unitsGuessed: units === null,
      catalogId: match ? null : listed?.id ?? null,
    };
  });
}
