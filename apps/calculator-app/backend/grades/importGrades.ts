"use server";

import { createClient } from "@/utils/supabase/server";
import { listUserCourses, type DisplayUserCourse } from "../courses/listUserCourses";
import { searchCourses } from "../courses/searchCourses";
import type { CatalogUnits } from "./matchGrades";
import { checkSaveRows, type SaveRow } from "./saveRows";

/**
 * Saving grades brought in from Canvas or a transcript into the student's Grades. Results, not
 * exceptions, as the Canvas actions do.
 */
export type SaveGradesResult =
  | { ok: true; added: number; updated: number; courses: DisplayUserCourse[] }
  | { ok: false; error: string };

const FAILED = "Couldn't save these grades.";
const compact = (code: string) => code.toUpperCase().replace(/\s+/g, "");

/** Catalog ids and units for new classes, by course code. A course with a range of units gets null. */
export async function lookUpUnits(codes: string[]): Promise<CatalogUnits> {
  const found: CatalogUnits = {};
  if (!Array.isArray(codes)) return found;
  for (const code of [...new Set(codes.filter((item) => typeof item === "string" && item.length <= 20))].slice(0, 20)) {
    try {
      const course = (await searchCourses(code)).find((item) => compact(item.code) === compact(code));
      if (course) found[code] = { id: course.catalog_course_id, units: course.units_min > 0 && course.units_min === course.units_max ? course.units_min : null };
    } catch {
      // Without the catalog the units are guessed, and the student checks them.
    }
  }
  return found;
}

/** Updates the student's classes the rows point at, adds the new ones, and returns their Grades. */
export async function saveImportedGrades(rows: SaveRow[]): Promise<SaveGradesResult> {
  const problem = checkSaveRows(rows);
  if (problem) return { ok: false, error: problem };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Sign in to save grades." };
  const userId = auth.user.id;
  const table = () => supabase.from("gpa-calc-user-courses");

  // Every class to update must be the student's own, or nothing is saved.
  const ids = rows.flatMap((row) => (row.existingId ? [row.existingId] : []));
  if (ids.length) {
    const { data, error } = await table().select("id").eq("user_id", userId).in("id", ids);
    if (error || data?.length !== ids.length) return { ok: false, error: FAILED };
  }

  let added = 0, updated = 0;
  try {
    for (const row of rows) {
      const grades = { letter_grade: row.letter, percent_grade: row.percent, units: row.units };
      if (row.existingId) {
        const { error } = await table().update(grades).eq("id", row.existingId).eq("user_id", userId);
        if (error) throw error;
        updated += 1;
        continue;
      }
      const source = row.catalogId ? "catalog" : "manual";
      const { error } = await table().insert({
        user_id: userId, season: row.season, year: row.year, source, catalog_course_id: row.catalogId, course_name: row.code.trim(), ...grades,
      });
      if (!error) { added += 1; continue; }
      if (error.code !== "23505") throw error;
      // Already there, added since the list was made: update it instead.
      let same = table().update(grades).eq("user_id", userId).eq("season", row.season).eq("year", row.year);
      same = row.catalogId ? same.eq("catalog_course_id", row.catalogId) : same.eq("source", "manual").eq("course_name", row.code.trim());
      const { error: again } = await same;
      if (again) throw again;
      updated += 1;
    }
    return { ok: true, added, updated, courses: await listUserCourses() };
  } catch {
    return { ok: false, error: FAILED };
  }
}
