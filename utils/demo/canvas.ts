import { canvasFeedUrl, type CanvasCourse } from "@/apps/syllabus-tracker/backend/canvas/feed";
import type { CoursesResult, SetupResult } from "@/apps/syllabus-tracker/backend/canvas/setup";

/** Canvas for the local demo: any link shaped like a real feed shows the sample student's classes. Nothing is fetched. */
const demoCourses: CanvasCourse[] = [
  { code: "CS 146", title: "Data Structures and Algorithms", assignments: 9, numbered: true },
  { code: "CS 147", title: "Computer Architecture", assignments: 6, numbered: true },
  { code: "MATH 129A", title: "Linear Algebra I", assignments: 7, numbered: true },
  { code: "PHIL 134", title: "Computers, Ethics and Society", assignments: 4, numbered: true },
  { code: "STAT 95", title: "Elementary Statistics", assignments: 8, numbered: true },
  { code: "SJSU Library", title: "SJSU Library Orientation", assignments: 1, numbered: false },
];
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function readDemoCanvasCourses(input: string): Promise<CoursesResult> {
  try { canvasFeedUrl(input); } catch (caught) { return { ok: false, error: caught instanceof Error ? caught.message : "Couldn't import from Canvas." }; }
  await pause(500);
  return { ok: true, courses: demoCourses };
}

export async function setUpDemoCanvas(_input: string, codes: string[]): Promise<SetupResult> {
  await pause(700);
  const picked = demoCourses.filter((course) => codes.includes(course.code));
  return { ok: true, classes: picked.length, assignments: picked.reduce((sum, course) => sum + course.assignments, 0) };
}
