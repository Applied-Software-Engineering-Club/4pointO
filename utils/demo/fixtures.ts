import type { DisplayUserCourse } from "@/apps/calculator-app/backend/courses/listUserCourses";
import { calculateCgpa } from "@/apps/calculator-app/backend/gpa";
import type { CatalogCourse } from "@/apps/calculator-app/backend/course-service";
import type { DashboardData } from "@/components/dashboard/model";
import { nextClassFrom, type ClassSlot } from "@/components/dashboard/nextClass";

// Deliberately non-database identifiers. Shown in the local demo and, moved to today, to visitors
// who haven't signed in (see components/dashboard/sample.ts). Never written anywhere.
export const demoGpaCourses: DisplayUserCourse[] = [
  ["CS 146", "A-", "91"], ["CS 147", "A", "95"], ["MATH 129A", "B+", "88"],
  ["STAT 95", "A-", "92"], ["PHIL 134", "A", "94"],
].map(([courseName, letterGrade, percentGrade], index) => ({
  id: `demo-course-${index}`, courseName, letterGrade, percentGrade,
  season: "Fall", year: "2026", credits: "3",
}));
/** The sample student's week of classes. "Up next" is worked out from these and the time of day. */
export const demoClassSlots: ClassSlot[] = [
  { day: 0, start: 600, end: 675, title: "Data structures & algorithms", code: "CS 146", professor: "Prof. Elena Rivera", location: "MacQuarrie 225 · Lecture 15" },
  { day: 0, start: 780, end: 855, title: "Elementary statistics", code: "STAT 95", professor: "Prof. Daniel Okafor", location: "Duncan 135" },
  { day: 1, start: 660, end: 735, title: "Computer architecture", code: "CS 147", professor: "Prof. Marcus Chen", location: "Engineering 189" },
  { day: 2, start: 600, end: 675, title: "Linear algebra", code: "MATH 129A", professor: "Prof. Priya Natarajan", location: "MacQuarrie 222" },
  { day: 3, start: 840, end: 915, title: "Computers, ethics & society", code: "PHIL 134", professor: "Prof. Sofia Alvarez", location: "Sweeney Hall 238" },
];
/** What each final is worth in the sample's syllabi, so the Finals card has an answer to show. */
export const demoFinalWeights: Record<string, number> = { CS146: 25, CS147: 30, MATH129A: 30, STAT95: 25, PHIL134: 20 };
/** The local demo's frozen moment: Monday, October 19, 9:41 AM. */
export const demoMinute = 9 * 60 + 41;
const sampleGpa = calculateCgpa(demoGpaCourses.map((course) => ({ ...course, units: Number(course.credits) }))).gpa;
export const demoDashboard: DashboardData = {
  name: null, date: "2026-10-19", term: "Fall 2026",
  semesterGpa: sampleGpa, cumulativeGpa: sampleGpa,
  courses: demoGpaCourses.map((course, index) => ({
    id: course.id, code: course.courseName,
    title: ["Data structures & algorithms", "Computer architecture", "Linear algebra", "Elementary statistics", "Computers, ethics & society"][index],
    grade: `${course.percentGrade}% · ${course.letterGrade}`,
    percent: Number(course.percentGrade),
  })),
  assignments: [
    { id: "demo-task-1", title: "Graph problem set", course: "CS 146", dueDate: "2026-10-19T23:59:00", completed: false },
    { id: "demo-task-2", title: "Probability practice", course: "STAT 95", dueDate: "2026-10-19T17:00:00", completed: false },
    { id: "demo-task-3", title: "Cache simulator", course: "CS 147", dueDate: "2026-10-19T18:00:00", completed: false },
    { id: "demo-task-4", title: "Ethics response", course: "PHIL 134", dueDate: "2026-10-18T09:00:00", completed: true },
    { id: "demo-task-5", title: "Eigenvalues worksheet", course: "MATH 129A", dueDate: "2026-10-21T23:59:00", completed: false },
    { id: "demo-task-6", title: "Midterm 2", course: "CS 147", dueDate: "2026-10-23T10:30:00", completed: false },
    // The rest of the term, so the weeks ahead have a shape: a busy start of November, finals in December.
    { id: "demo-task-7", title: "Problem set 6", course: "MATH 129A", dueDate: "2026-10-28T23:59:00", completed: false },
    { id: "demo-task-8", title: "Term paper draft", course: "PHIL 134", dueDate: "2026-11-03T23:59:00", completed: false },
    { id: "demo-task-9", title: "Midterm", course: "STAT 95", dueDate: "2026-11-05T13:30:00", completed: false },
    { id: "demo-task-10", title: "Shortest paths project", course: "CS 146", dueDate: "2026-11-06T23:59:00", completed: false },
    { id: "demo-task-11", title: "Problem set 8", course: "MATH 129A", dueDate: "2026-11-18T23:59:00", completed: false },
    { id: "demo-task-12", title: "Pipelined CPU project", course: "CS 147", dueDate: "2026-12-04T23:59:00", completed: false },
    { id: "demo-task-13", title: "Final exam", course: "CS 146", dueDate: "2026-12-14T09:45:00", completed: false },
    { id: "demo-task-14", title: "Final exam", course: "MATH 129A", dueDate: "2026-12-15T07:15:00", completed: false },
    { id: "demo-task-15", title: "Final exam", course: "CS 147", dueDate: "2026-12-16T09:45:00", completed: false },
  ],
  events: [
    { id: "demo-event-1", title: "Algorithms · MacQuarrie 225", day: 0, start: 600, end: 675, kind: "class" },
    { id: "demo-event-2", title: "Statistics · Duncan 135", day: 0, start: 780, end: 855, kind: "class" },
    { id: "demo-event-3", title: "Graph practice · King Library", day: 0, start: 900, end: 960, kind: "study" },
    { id: "demo-event-4", title: "Climbing with Jules", day: 0, start: 1080, end: 1140, kind: "personal" },
    { id: "demo-event-5", title: "Computer architecture", day: 1, start: 660, end: 735, kind: "class" },
    { id: "demo-event-6", title: "Linear algebra", day: 2, start: 600, end: 675, kind: "class" },
    { id: "demo-event-7", title: "Ethics seminar", day: 3, start: 840, end: 915, kind: "class" },
    { id: "demo-event-8", title: "Weekly review · King Library", day: 4, start: 900, end: 960, kind: "study" },
  ],
  nextClass: nextClassFrom(demoClassSlots, 0, demoMinute),
  classCount: 5,
  degree: { completed: 60, total: 120, label: "B.S. Computer Science" },
  professors: [{ name: "Elena Rivera", course: "CS 146" }, { name: "Marcus Chen", course: "CS 147" }, { name: "Priya Natarajan", course: "MATH 129A" }],
  signedIn: true,
};
export async function searchDemoCourses(query: string): Promise<CatalogCourse[]> {
  return demoDashboard.courses.filter((course) => `${course.code} ${course.title}`.toLowerCase().includes(query.toLowerCase())).map((course) => ({
    catalog_course_id: course.id, code: course.code, title: course.title,
    subject: course.code.split(" ")[0], number: course.code.split(" ")[1], units_min: 3, units_max: 3,
    description: "Sample course for the local demo. No catalog connection is used.",
    prerequisites: null, corequisites: null, grading: null, notes: null, section: null, source_url: null,
  }));
}
