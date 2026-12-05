import { MAX_CATALOG_COURSE_ID_LENGTH, MAX_COURSE_BATCH, MAX_COURSE_NAME_LENGTH, SEASONS } from "../courses/userCourse";
import { gradeLetters, type ImportRow } from "./matchGrades";

/** One checked row as the save action takes it: an update when existingId is set, else a new class. */
export type SaveRow = {
  existingId: string | null;
  code: string;
  season: string;
  year: string;
  letter: string | null;
  percent: string | null;
  units: number;
  catalogId: string | null;
};

const failed = "Couldn't save these grades.";

/** The ticked rows of the check list, ready to save. */
export function toSaveRows(rows: ImportRow[]): SaveRow[] {
  return rows.filter((row) => row.include).map((row) => ({
    existingId: row.existingId, code: row.code, season: row.season, year: row.year, letter: row.letter,
    percent: row.percent === null ? null : String(Math.round(row.percent * 100) / 100),
    units: row.units ?? 3, catalogId: row.catalogId,
  }));
}

function rowProblem(row: SaveRow) {
  const code = typeof row.code === "string" ? row.code.trim() : "";
  if (!code || code.length > MAX_COURSE_NAME_LENGTH) return true;
  if (!(SEASONS as readonly string[]).includes(row.season) || !/^\d{4}$/.test(row.year)) return true;
  if (row.letter !== null && !gradeLetters.includes(row.letter)) return true;
  if (row.percent !== null && (!/^\d{1,3}(\.\d{1,2})?$/.test(row.percent) || Number(row.percent) > 100)) return true;
  if (typeof row.units !== "number" || !(row.units >= 0.5 && row.units <= 6)) return true;
  if (row.existingId !== null && (typeof row.existingId !== "string" || !row.existingId || row.existingId.length > 64)) return true;
  if (row.catalogId !== null && (typeof row.catalogId !== "string" || !row.catalogId || row.catalogId.length > MAX_CATALOG_COURSE_ID_LENGTH)) return true;
  return false;
}

/** The error to show when the rows can't all be saved, or null when they can. */
export function checkSaveRows(rows: SaveRow[]): string | null {
  if (!Array.isArray(rows) || rows.length > MAX_COURSE_BATCH || rows.some(rowProblem)) return failed;
  const keys = rows.map((row) => row.existingId ?? `${row.season} ${row.year} ${row.code.trim().toUpperCase()}`);
  return new Set(keys).size === keys.length ? null : failed;
}
