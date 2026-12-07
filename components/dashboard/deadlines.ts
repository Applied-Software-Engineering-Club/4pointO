/** What's due and when, worked out once and shared by the assignments chip, the calendar and notifications. */
import { differenceInCalendarDays, parseISO } from "date-fns";
import type { DashboardAssignment } from "./model";

export type Notice = { id: string; title: string; course: string; dueDate: string; tone: "late" | "today" | "soon" | "exam"; when: string };

export const isExam = (title: string) => /\b(exam|midterm|final)\b/i.test(title) && !/\bfinal\s+(project|report|paper|essay|presentation)\b/i.test(title);

/** Whole days from `today` to the day something is due; negative once it's past. */
export function daysUntil(dueDate: string, today: string) {
  return differenceInCalendarDays(parseISO(dueDate.slice(0, 10)), parseISO(today));
}

function when(days: number) {
  if (days < -1) return `${-days} days late`;
  if (days === -1) return "Due yesterday";
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `In ${days} days`;
}

/**
 * Open work that's late (this past week), due today or in the next two days, plus the next exam
 * however far off it is. Late first, then soonest.
 */
export function buildNotices(assignments: DashboardAssignment[], today: string): Notice[] {
  const open = assignments
    .filter((task): task is DashboardAssignment & { dueDate: string } => !task.completed && Boolean(task.dueDate))
    .map((task) => ({ task, days: daysUntil(task.dueDate, today) }))
    .sort((a, b) => a.days - b.days || a.task.dueDate.localeCompare(b.task.dueDate));
  const notices: Notice[] = open
    .filter(({ days }) => days >= -7 && days <= 2)
    .map(({ task, days }) => ({ id: `${task.id}:${task.dueDate}`, title: task.title, course: task.course, dueDate: task.dueDate, tone: days < 0 ? "late" : days === 0 ? "today" : isExam(task.title) ? "exam" : "soon", when: when(days) }));
  const exam = open.find(({ task, days }) => days > 2 && isExam(task.title));
  if (exam) notices.push({ id: `${exam.task.id}:${exam.task.dueDate}`, title: exam.task.title, course: exam.task.course, dueDate: exam.task.dueDate, tone: "exam", when: when(exam.days) });
  return notices;
}

/**
 * Minutes from `minute` on `today` (minutes after midnight on campus) until something is due, for
 * deadlines with a time. Null for date-only ones, which are due sometime that day.
 */
export function minutesUntil(dueDate: string, today: string, minute: number) {
  if (dueDate.length <= 10) return null;
  const [hour, min] = dueDate.slice(11, 16).split(":").map(Number);
  return daysUntil(dueDate, today) * 1440 + hour * 60 + min - minute;
}

export type DueStatus = { label: string; tone: "late" | "today" | "soon" | "later" };
/** "In 3 hr", "2 hr late", "45 min late", then "Today", "Tomorrow", "4 days", "2 wk" further out. */
export function dueStatus(dueDate: string, today: string, minute: number): DueStatus {
  const days = daysUntil(dueDate, today);
  const left = minutesUntil(dueDate, today, minute);
  if (left !== null && left < 0) {
    const over = -left;
    return { label: over < 60 ? `${over} min late` : over < 1440 ? `${Math.floor(over / 60)} hr late` : `${Math.max(1, -days)} ${-days === 1 ? "day" : "days"} late`, tone: "late" };
  }
  if (left !== null && left < 60) return { label: `In ${Math.max(1, left)} min`, tone: "today" };
  if (left !== null && left < 12 * 60) return { label: `In ${Math.floor(left / 60)} hr`, tone: "today" };
  if (days < 0) return { label: "Late", tone: "late" };
  if (days === 0) return { label: "Today", tone: "today" };
  if (days === 1) return { label: "Tomorrow", tone: "soon" };
  if (days < 7) return { label: `${days} days`, tone: "soon" };
  return { label: `${Math.round(days / 7)} wk`, tone: "later" };
}
