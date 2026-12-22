/**
 * The sample student as each tool sees them: grades, classes, assignments, the weekly schedule and a
 * transcript. All of it comes from the desktop's fixtures and is moved to `today` the same way the
 * desktop is (components/dashboard/sample.ts), so every tool agrees with the desktop. Never saved.
 */
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import type { DisplayUserCourse } from "@/apps/calculator-app/backend/courses/listUserCourses";
import type { TranscriptCourse } from "@/apps/course-planner/backend/parseTranscript";
import type { UserCourse } from "@/apps/syllabus-tracker/backend/courses/userCourse";
import type { ScheduleEvent } from "@/apps/syllabus-tracker/backend/schedule/scheduleEvent";
import type { TodoItem } from "@/apps/syllabus-tracker/backend/todo/todoItem";
import { emptyDashboard } from "@/components/dashboard/model";
import { demoClassSlots, demoDashboard, demoGpaCourses } from "./fixtures";

/** How far the sample moves to reach `today`, and how far its week turns. */
export function sampleShift(today: string) {
  const days = differenceInCalendarDays(parseISO(today), parseISO(demoDashboard.date));
  return { days, turn: ((days % 7) + 7) % 7 };
}
function move(value: string, days: number) {
  return format(addDays(parseISO(value), days), value.length <= 10 ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ss");
}
/** "Fall 2026" → { season: "Fall", year: "2026" }, for the term `today` falls in. */
export function sampleTerm(today: string) {
  const [season, year] = emptyDashboard(today).term.split(" ");
  return { season, year };
}

/** This term's grades, in this term. */
export function sampleGrades(today: string): DisplayUserCourse[] {
  const term = sampleTerm(today);
  return demoGpaCourses.map((course) => ({ ...course, ...term }));
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const details: Record<string, { prerequisites: string; office: [string, string, string]; progress: [number, number, number, number, number, number] }> = {
  "CS 146": { prerequisites: "CS 46B, MATH 30, MATH 42", office: ["Tue Thu", "13:30", "14:30"], progress: [7, 12, 1, 3, 1, 2] },
  "STAT 95": { prerequisites: "MATH 19", office: ["Wed", "10:00", "11:00"], progress: [8, 14, 1, 2, 0, 1] },
  "CS 147": { prerequisites: "CS 47", office: ["Mon", "15:00", "16:00"], progress: [5, 10, 1, 2, 0, 1] },
  "MATH 129A": { prerequisites: "MATH 31", office: ["Thu", "11:00", "12:00"], progress: [6, 11, 1, 3, 0, 0] },
  "PHIL 134": { prerequisites: "", office: ["Mon Wed", "12:00", "13:00"], progress: [4, 8, 0, 1, 0, 1] },
};
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** The five classes, with the same ids as their grades, meeting on the turned week. */
export function sampleCourses(today: string): UserCourse[] {
  const { turn } = sampleShift(today);
  return demoGpaCourses.map((grade) => {
    const slot = demoClassSlots.find((item) => item.code === grade.courseName)!;
    const extra = details[grade.courseName];
    const [homeworkCompleted, homeworkTotal, examsCompleted, examsTotal, projectsCompleted, projectsTotal] = extra.progress;
    return {
      id: grade.id, courseNumber: slot.code, courseName: slot.title,
      courseDays: weekdays[(slot.day + turn) % 7], courseStart: clock(slot.start), courseEnd: clock(slot.end),
      officeHoursDays: extra.office[0], officeHoursStart: extra.office[1], officeHoursEnd: extra.office[2],
      professorName: slot.professor.replace(/^Prof\. /, ""), professorEmail: "", prerequisites: extra.prerequisites,
      homeworkCompleted, homeworkTotal, examsCompleted, examsTotal, projectsCompleted, projectsTotal,
    };
  });
}

/** The desktop's assignments, as Courses lists them, filed under their class. */
export function sampleTodos(today: string): TodoItem[] {
  const { days } = sampleShift(today);
  const courses = sampleCourses(today);
  return demoDashboard.assignments.map((task) => ({
    id: task.id, title: task.title, completed: task.completed,
    dueDate: task.dueDate && move(task.dueDate, days).slice(0, 10), // Courses keeps to-dos by day.
    courseId: courses.find((course) => course.courseNumber === task.course)?.id ?? null,
    createdAt: demoDashboard.date,
  }));
}

const colors: Record<string, string> = { class: "#1d4ed8", study: "#047857", personal: "#6d28d9" };
/** The desktop also lists classes as events; in the tools they come from the class list. */
export const isSampleClass = (id: string) => demoDashboard.events.some((event) => event.id === id && event.kind === "class");
/** The desktop's study time and the rest of the week, as the Calendar keeps it: Sunday = 0. */
export function sampleEvents(today: string): ScheduleEvent[] {
  const { turn } = sampleShift(today);
  return demoDashboard.events.filter((event) => event.kind !== "class").map((event) => ({
    id: event.id, title: event.title, start: event.start, end: event.end, color: colors[event.kind],
    day: ((event.day + turn) % 7 + 1) % 7,
  }));
}

/** Two years in: 60 units done, this term's five classes in progress. */
const history: [string, string, number, string][][] = [
  [["CS 46A", "Introduction to Programming", 4, "A"], ["MATH 30", "Calculus I", 3, "A-"], ["MATH 42", "Discrete Mathematics", 3, "B+"], ["ENGL 1A", "First Year Writing", 3, "A"], ["PSYC 1", "General Psychology", 3, "A"]],
  [["CS 46B", "Introduction to Data Structures", 4, "A-"], ["MATH 31", "Calculus II", 4, "B"], ["ENGL 1B", "Argument and Analysis", 3, "A-"], ["COMM 20", "Public Speaking", 3, "A"]],
  [["CS 47", "Introduction to Computer Systems", 3, "B+"], ["CS 49J", "Programming in Java", 3, "A"], ["MATH 142", "Introduction to Combinatorics", 3, "B+"], ["PHYS 50", "General Physics/Mechanics", 4, "B"], ["HIST 15", "Essentials of U.S. History", 3, "A-"]],
  [["CS 151", "Object-Oriented Design", 3, "A-"], ["MATH 32", "Calculus III", 3, "B"], ["PHYS 51", "General Physics/Electricity and Magnetism", 4, "B+"], ["POLS 15", "Essentials of U.S. Government", 3, "A"], ["KIN 1", "Physical Education", 1, "A"]],
];
const points: Record<string, number> = { A: 4, "A-": 3.7, "B+": 3.3, B: 3 };
function earlierTerm({ season, year }: { season: string; year: string }) {
  return season === "Fall" ? { season: "Spring", year } : { season: "Fall", year: String(Number(year) - 1) };
}

export function sampleTranscript(today: string): TranscriptCourse[] {
  const current = sampleTerm(today);
  const terms = [earlierTerm(current)];
  while (terms.length < history.length) terms.unshift(earlierTerm(terms[0]));
  const past = history.flatMap((courses, index) => courses.map(([code, title, units, letterGrade]) => ({
    code, title, units: units.toFixed(1), letterGrade, points: (points[letterGrade] * units).toFixed(1),
    ...terms[index], attemptedUnits: units.toFixed(1), gpaUnits: units.toFixed(1), earnedUnits: units.toFixed(1),
  })));
  const now = demoClassSlots.map((slot) => ({
    code: slot.code, title: slot.title, units: "3.0", letterGrade: "", points: "0.0",
    ...current, attemptedUnits: "3.0", gpaUnits: "0.0", earnedUnits: "0.0",
  }));
  return [...past, ...now];
}
