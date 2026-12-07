/**
 * The line under the greeting: what matters today, in a sentence or two, worked out from what's
 * already on the desktop (assignments, exams, grades, the final's weight, today's classes).
 */
import { format, parseISO } from "date-fns";
import type { DashboardAssignment, DashboardCourse } from "./model";
import { daysUntil, isExam, minutesUntil } from "./deadlines";
import { courseKey, neededOnFinal, typicalCutoffs, type GradingStore } from "./finals";

type Dated = DashboardAssignment & { dueDate: string };
export type BriefInput = {
  assignments: DashboardAssignment[];
  courses: DashboardCourse[];
  grading: GradingStore;
  today: string;
  /** Minutes after midnight on campus: work whose time today has passed counts as late. */
  minute?: number;
  classesToday: number;
};

const lateWindow = 3;
const lookahead = 14;
const examWindow = 10;
/** Live assignments with no course get this placeholder, which reads badly in a sentence. */
const hasCourse = (task: Dated) => Boolean(task.course) && task.course !== "Assignment";

function time(due: string) {
  const date = parseISO(due);
  return format(date, date.getMinutes() ? "h:mm a" : "h a");
}
/** "Graph problem set for CS 146". */
function named(task: Dated) {
  return hasCourse(task) && !task.title.toUpperCase().includes(task.course.toUpperCase()) ? `${task.title} for ${task.course}` : task.title;
}
/** "CS 147 Midterm 2", for exams, which read better with the course first. */
function examName(task: Dated) {
  return hasCourse(task) && !task.title.toUpperCase().includes(task.course.toUpperCase()) ? `${task.course} ${task.title}` : task.title;
}
function day(days: number, due: string) {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 7) return `on ${format(parseISO(due), "EEEE")}`;
  return `in ${days} days`;
}
const article = (letter: string) => (/^[AF]/.test(letter) ? "an" : "a");

/** ", and you need 71% on it for a B", when the course's grade and the final's weight are known. */
function finalNeed(task: Dated, courses: DashboardCourse[], grading: GradingStore) {
  if (!/\bfinal\b/i.test(task.title)) return "";
  const course = courses.find((item) => courseKey(item.code) === courseKey(task.course));
  const entry = course && grading[courseKey(course.code)];
  if (!course || course.percent === null || !entry?.finalWeight) return "";
  const cutoffs = [...(entry.cutoffs.length ? entry.cutoffs : typicalCutoffs)].sort((a, b) => b.min - a.min);
  const reachable = cutoffs.map((cutoff) => ({ ...cutoff, needed: neededOnFinal(course.percent!, entry.finalWeight!, cutoff.min) })).find((option) => option.needed <= 100);
  if (!reachable) return "";
  // Rounded first, so floating-point dust (94.00000000000001) doesn't turn 94% into 95%.
  if (reachable.needed <= 0) return `, and you keep ${article(reachable.letter)} ${reachable.letter} even with a 0`;
  return `, and you need ${Math.ceil(Math.round(reachable.needed * 100) / 100)}% on it for ${article(reachable.letter)} ${reachable.letter}`;
}

/** Up to two sentences. Late work first, then today (or what's next), then an exam coming up. */
export function dailyBrief({ assignments, courses, grading, today, minute, classesToday }: BriefInput): string {
  const open = assignments
    .filter((task): task is Dated => !task.completed && Boolean(task.dueDate))
    .map((task) => {
      const days = daysUntil(task.dueDate, today);
      const passed = minute !== undefined && days === 0 && (minutesUntil(task.dueDate, today, minute) ?? 0) < 0;
      return { task, days, passed };
    })
    .sort((a, b) => a.task.dueDate.localeCompare(b.task.dueDate));
  const sentences: string[] = [];
  const mentioned = new Set<string>();

  const late = open.filter(({ days, passed }) => passed || (days < 0 && days >= -lateWindow)).at(-1);
  if (late) {
    sentences.push(`${named(late.task)} was due ${late.passed ? `at ${time(late.task.dueDate)}` : late.days === -1 ? "yesterday" : `${-late.days} days ago`}.`);
    mentioned.add(late.task.id);
  }

  const dueToday = open.filter(({ days, passed }) => days === 0 && !passed);
  const dueTomorrow = open.filter(({ days }) => days === 1);
  const next = open.find(({ days }) => days > 0 && days <= lookahead);
  if (dueToday.length === 1) {
    const { task } = dueToday[0];
    sentences.push(`${named(task)} is due today${task.dueDate.length > 10 ? ` at ${time(task.dueDate)}` : ""}.`);
  } else if (dueToday.length > 1) {
    const { task } = dueToday[0];
    sentences.push(`${dueToday.length} things are due today, starting with ${task.title}${task.dueDate.length > 10 ? ` at ${time(task.dueDate)}` : ""}.`);
  } else if (dueTomorrow.length === 1) {
    sentences.push(`Nothing due today. ${named(dueTomorrow[0].task)} is due tomorrow.`);
  } else if (dueTomorrow.length > 1) {
    sentences.push(`Nothing due today. ${dueTomorrow.length} things are due tomorrow.`);
  } else if (next) {
    const exam = isExam(next.task.title);
    sentences.push(`Nothing due today. Next up: ${exam ? examName(next.task) : named(next.task)}, ${day(next.days, next.task.dueDate)}${exam ? finalNeed(next.task, courses, grading) : ""}.`);
  } else if (!late) {
    sentences.push("Nothing due in the next two weeks.");
  }
  for (const { task } of [...dueToday, ...(dueToday.length ? [] : dueTomorrow), ...(dueToday.length || dueTomorrow.length || !next ? [] : [next])]) mentioned.add(task.id);

  const exam = open.find(({ task, days }) => days > 0 && days <= examWindow && isExam(task.title) && !mentioned.has(task.id));
  if (exam && sentences.length < 2) {
    const name = examName(exam.task);
    sentences.push(`${name.charAt(0).toUpperCase()}${name.slice(1)} is ${day(exam.days, exam.task.dueDate)}${finalNeed(exam.task, courses, grading)}.`);
  }
  if (sentences.length < 2 && classesToday > 0) sentences.push(`${classesToday} ${classesToday === 1 ? "class" : "classes"} today.`);
  return sentences.slice(0, 2).join(" ");
}
