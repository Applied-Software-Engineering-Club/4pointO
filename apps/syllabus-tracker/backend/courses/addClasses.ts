"use server";

import { createClient } from "@/utils/supabase/server";
import { cleanNewClasses, isBlank, meetingDays, type NewClass } from "./meetingTimes";

export type AddClassesResult = { ok: true; added: number } | { ok: false; error: string };

/**
 * Adds classes a student typed in during setup, or one from a classmate's invite link. The code is
 * all that's needed; times are optional. A class they already have is left as it is.
 */
export async function addClasses(input: NewClass[]): Promise<AddClassesResult> {
  const classes = cleanNewClasses(input);
  if (!classes.length) return { ok: false, error: "Add at least one class." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Sign in to add classes." };
  const userId = auth.user.id;
  const { data: existing, error: readError } = await supabase.from("user-courses").select("course_number").eq("user_id", userId);
  if (readError) return { ok: false, error: "Couldn't add your classes. Try again in a minute." };
  const have = new Set((existing ?? []).map((row) => String(row.course_number ?? "").toUpperCase().replace(/\s+/g, " ").trim()));
  const fresh = classes.filter((item) => !have.has(item.code));
  if (!fresh.length) return { ok: true, added: 0 };
  const { error } = await supabase.from("user-courses").insert(fresh.map((item) => {
    const timed = !isBlank(item);
    return {
      user_id: userId,
      course_number: item.code,
      course_name: item.title || item.code,
      course_days: timed ? meetingDays(item.days) : null,
      course_start: timed ? item.start : null,
      course_end: timed ? item.end : null,
      professor_name: item.professor || null,
      homework_completed: 0, homework_total: 0, exams_completed: 0, exams_total: 0, projects_completed: 0, projects_total: 0,
    };
  }));
  if (error) return { ok: false, error: "Couldn't add your classes. Try again in a minute." };
  return { ok: true, added: fresh.length };
}
