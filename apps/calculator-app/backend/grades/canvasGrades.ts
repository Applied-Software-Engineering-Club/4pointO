import { canvasCourseName } from "../../../syllabus-tracker/backend/canvas/feed";

/**
 * Reads the grades out of Canvas's Grades page: text a student pasted, or text read from their
 * screenshot of it. Works for the website's table and the Canvas app's list.
 */
export type FoundGrade = {
  code: string;
  title: string;
  season: string;
  year: string;
  /** The class's running total, 0–100, or null when Canvas shows only a letter or nothing. */
  percent: number | null;
  letter: string | null;
  /** True when the letter was worked out from the percent rather than shown by Canvas. */
  estimated: boolean;
  units: number | null;
  /** capped: over 100% and held at 100. no-grade: nothing graded yet. not-counted: a grade GPA doesn't use. */
  note: "" | "capped" | "no-grade" | "not-counted";
};

const cutoffs: [number, string][] = [[97, "A+"], [93, "A"], [90, "A-"], [87, "B+"], [83, "B"], [80, "B-"], [77, "C+"], [73, "C"], [70, "C-"], [67, "D+"], [63, "D"], [60, "D-"]];

/** The usual SJSU letter for a percent. A class's syllabus may set its own cutoffs. */
export function letterFor(percent: number): string {
  return cutoffs.find(([floor]) => percent >= floor)?.[1] ?? "F";
}

/** The semester a date falls in, by the desktop's rule: Spring before July, Fall from July. */
export function currentTerm(date: string): { season: "Spring" | "Fall"; year: string } {
  const [year, month] = date.split("-");
  return { season: Number(month) < 7 ? "Spring" : "Fall", year };
}

const letter = String.raw`(?:[A-D][+-]?|F)`;
const percent = String.raw`(\d{1,3}(?:\.\d+)?)\s*%`;
// A grade as a cell: a percent with or without a letter beside it, a letter alone, or nothing yet.
const gradeCell = new RegExp(String.raw`^(?:(${letter})\s*\(?\s*${percent}\s*\)?|${percent}\s*\(?\s*(${letter})?\s*\)?|(${letter})|(--|N\/?A|No grade))$`, "i");
// The same at the end of a class's line. A letter alone counts only after a tab, so a title like "Physics A" isn't read as a grade.
const percentAtEnd = new RegExp(String.raw`[\t ]+((?:${letter}\s*\(?\s*)?${percent}\s*\)?(?:\s*${letter})?)\s*$`, "i");
const cellAtEnd = /\t+\s*([^\t]+?)\s*$/;

type Grade = { percent: number | null; letter: string | null };

function readGrade(cell: string): Grade | null {
  const match = gradeCell.exec(cell.trim());
  if (!match) return null;
  const [, letterBefore, percentAfterLetter, percentFirst, letterAfter, letterAlone, nothing] = match;
  if (nothing) return { percent: null, letter: null };
  const value = percentAfterLetter ?? percentFirst;
  const shown = letterBefore ?? letterAfter ?? letterAlone;
  return { percent: value === undefined ? null : Number(value), letter: shown ? shown.toUpperCase() : null };
}

/** A class's line split into its name and, when it carries one, its grade. */
function splitLine(line: string): { name: string; grade: Grade | null } {
  const atEnd = percentAtEnd.exec(line) ?? cellAtEnd.exec(line);
  const grade = atEnd ? readGrade(atEnd[1]) : null;
  return grade && atEnd ? { name: line.slice(0, atEnd.index), grade } : { name: line, grade: null };
}

function found(name: string, grade: Grade, term: { season: string; year: string }): FoundGrade {
  const { code, title } = canvasCourseName(name);
  let value = grade.percent;
  let note: FoundGrade["note"] = value === null && grade.letter === null ? "no-grade" : "";
  if (value !== null) {
    if (value > 100) { value = 100; note = "capped"; }
    value = Math.round(value * 100) / 100;
  }
  const estimated = grade.letter === null && value !== null;
  return { code, title, ...term, percent: value, letter: grade.letter ?? (value === null ? null : letterFor(value)), estimated, units: null, note };
}

/** Every class with a grade (or a "--" for none yet) in the text, in order, each class once. */
export function parseCanvasGrades(text: string, date: string): FoundGrade[] {
  const term = currentTerm(date);
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  // Judged on the name alone: "Total 93.2%" would otherwise read as a course "TOTAL 93".
  const isClass = (line: string) => canvasCourseName(splitLine(line).name).numbered;
  const rows: FoundGrade[] = [];
  const seen = new Set<string>();
  for (let at = 0; at < lines.length; at++) {
    if (!isClass(lines[at])) continue;
    const { name, grade: onLine } = splitLine(lines[at]);
    let grade = onLine;
    // The Canvas app puts the grade on the line under the class's name.
    const next = lines[at + 1];
    if (!grade && next !== undefined && !isClass(next)) {
      grade = readGrade(next);
      if (grade) at += 1;
    }
    if (!grade) continue;
    const row = found(name, grade, term);
    if (!row.code || seen.has(row.code)) continue;
    seen.add(row.code);
    rows.push(row);
  }
  return rows;
}
