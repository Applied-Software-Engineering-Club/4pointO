"use server";

import { createClient } from "@/utils/supabase/server";
import { addUserCourse } from "../courses/addUserCourse";
import { connectCanvas } from "./actions";
import { canvasCourses, canvasFeedUrl, fetchCanvasFeed, parseCanvasFeed, type CanvasCourse } from "./feed";

/**
 * First-run setup from Canvas: read which classes a student's feed has, then add the ones they
 * pick and bring in their assignments. Results, not exceptions, as in ./actions.
 */
export type CoursesResult = { ok: true; courses: CanvasCourse[] } | { ok: false; error: string };
/** The classes this added, for the next step to ask when they meet. */
export type AddedClass = { id: string; code: string; title: string };
export type SetupResult = { ok: true; classes: AddedClass[]; assignments: number } | { ok: false; error: string };

const FAILED = "Couldn't import from Canvas. Try again in a minute.";

function pacificToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

async function signedIn() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? null : { supabase, userId: user.id };
}

/** This semester's classes in the student's Canvas feed. Nothing is saved yet. */
export async function readCanvasCourses(input: string): Promise<CoursesResult> {
  let link: string;
  try {
    link = canvasFeedUrl(input);
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : FAILED };
  }
  // Only for students: the feed is fetched from here, so it isn't open to anyone.
  if (!(await signedIn())) return { ok: false, error: "Sign in to connect Canvas." };
  try {
    return { ok: true, courses: canvasCourses(parseCanvasFeed(await fetchCanvasFeed(link)), pacificToday()) };
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : FAILED };
  }
}

/** Adds the picked classes (ones not already added), saves the feed, and imports its assignments, matched to those classes. */
export async function setUpFromCanvas(input: string, codes: string[]): Promise<SetupResult> {
  const found = await readCanvasCourses(input);
  if (!found.ok) return found;
  const session = await signedIn();
  if (!session) return { ok: false, error: "Sign in to connect Canvas." };
  const { data, error } = await session.supabase.from("user-courses").select("course_number").eq("user_id", session.userId);
  if (error) return { ok: false, error: FAILED };
  const compact = (code: string) => code.toUpperCase().replace(/\s+/g, "");
  const have = new Set((data ?? []).map((row) => compact(String(row.course_number ?? ""))));
  const wanted = new Set(codes.slice(0, 20));
  const picked = found.courses.filter((course) => wanted.has(course.code) && !have.has(compact(course.code)));
  const classes: AddedClass[] = [];
  try {
    for (const course of picked) {
      const added = await addUserCourse({
        courseNumber: course.code, courseName: course.title || course.code,
        courseDays: "", courseStart: "", courseEnd: "", officeHoursDays: "", officeHoursStart: "", officeHoursEnd: "",
        professorName: "", professorEmail: "", prerequisites: "",
        homeworkCompleted: 0, homeworkTotal: 0, examsCompleted: 0, examsTotal: 0, projectsCompleted: 0, projectsTotal: 0,
      });
      classes.push({ id: added.id, code: added.courseNumber, title: course.title });
    }
  } catch {
    return { ok: false, error: "Couldn't add your classes. Try again in a minute." };
  }
  const imported = await connectCanvas(input);
  if (!imported.ok) return imported;
  return { ok: true, classes, assignments: imported.added + imported.updated };
}
