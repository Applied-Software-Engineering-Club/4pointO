/** Picks the few open assignments worth starting now, each with a short reason. */
import type { DashboardAssignment } from "./model";
import { daysUntil, isExam, minutesUntil } from "./deadlines";

export type Pick = { task: DashboardAssignment & { dueDate: string }; reason: string; tone: "late" | "today" | "soon" | "exam" | "later" };

const project = /\b(project|presentation)\b/i;
const paper = /\b(essay|paper|report)\b/i;
/** Late work this recent can still be turned in; older is left to the Assignments list. */
const lateWindow = 3;
const lookahead = 14;

/** What kind of work a title names, and how many days early it's worth starting. */
export function workKind(title: string) {
  if (isExam(title)) return { name: "Exam", lead: 3 } as const;
  if (project.test(title)) return { name: "Project", lead: 2 } as const;
  if (paper.test(title)) return { name: "Paper", lead: 2 } as const;
  return { name: "", lead: 0 } as const;
}

function reason(name: string, days: number, left: number | null) {
  if (left !== null && left < 0 && days === 0) return left > -60 ? `${-left} min late` : `${Math.floor(-left / 60)} hr late`;
  if (days < 0) return days === -1 ? "Due yesterday" : `${-days} days late`;
  if (left !== null && days === 0 && left < 12 * 60) return name === "Exam" ? (left < 60 ? `Exam in ${Math.max(1, left)} min` : `Exam in ${Math.floor(left / 60)} hr`) : left < 60 ? `Due in ${Math.max(1, left)} min` : `Due in ${Math.floor(left / 60)} hr`;
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  if (name === "Exam") return `Exam ${when}`;
  return name ? `${name} due ${when}` : `Due ${when}`;
}

/**
 * Late work first (most recent first), then by how soon it needs starting: exams count as due three
 * days early, projects and papers two. If that leaves out an exam this week, it takes the last spot.
 * With `minute` (minutes after midnight), work whose time today has passed counts as late, and
 * today's reasons say how many hours are left.
 */
export function pickNext(assignments: DashboardAssignment[], today: string, count = 3, minute?: number): Pick[] {
  const ranked = assignments
    .filter((task): task is DashboardAssignment & { dueDate: string } => !task.completed && Boolean(task.dueDate))
    .map((task) => {
      const days = daysUntil(task.dueDate, today);
      const { name, lead } = workKind(task.title);
      const left = minute === undefined ? null : minutesUntil(task.dueDate, today, minute);
      const late = days < 0 || (left !== null && left < 0);
      return { task, days, name, left, late, rank: late ? -100 - days : days - lead };
    })
    .filter(({ days }) => days >= -lateWindow && days <= lookahead)
    .sort((a, b) => a.rank - b.rank || a.task.dueDate.localeCompare(b.task.dueDate));
  const picks = ranked.slice(0, count);
  const exam = ranked.find((item) => item.name === "Exam" && item.days >= 0 && item.days <= 7);
  if (exam && picks.length === count && !picks.includes(exam)) picks[count - 1] = exam;
  return picks.map(({ task, days, name, left, late }) => ({
    task,
    reason: reason(name, days, left),
    tone: late ? "late" : days === 0 ? "today" : name === "Exam" ? "exam" : days <= 2 ? "soon" : "later",
  }));
}
