/** The weeks ahead, each weighed by what's due in it, so a hard week shows up before it arrives. */
import { addDays, addWeeks, differenceInCalendarWeeks, format, parseISO, startOfWeek } from "date-fns";
import type { DashboardAssignment } from "./model";
import { daysUntil } from "./deadlines";
import { workKind } from "./priorities";

export type WeekItem = { id: string; title: string; course: string; dueDate: string; kind: "exam" | "project" | "paper" | "work" };
export type Week = { start: string; items: WeekItem[]; load: number };

/** An exam weighs as much as three ordinary assignments; a project or paper, two. */
const weight = { exam: 3, project: 2, paper: 2, work: 1 } as const;
const minWeeks = 6;
const maxWeeks = 16;

function kindOf(title: string): WeekItem["kind"] {
  const { name } = workKind(title);
  return name === "Exam" ? "exam" : name === "Project" ? "project" : name === "Paper" ? "paper" : "work";
}

/** From this week to the last week with something due (at least six, at most sixteen). Empty when nothing is due. */
export function weeksAhead(assignments: DashboardAssignment[], today: string): Week[] {
  const first = startOfWeek(parseISO(today), { weekStartsOn: 1 });
  const items = assignments
    .filter((task): task is DashboardAssignment & { dueDate: string } => !task.completed && Boolean(task.dueDate) && daysUntil(task.dueDate!, today) >= 0)
    .map((task) => ({ id: task.id, title: task.title, course: task.course, dueDate: task.dueDate, kind: kindOf(task.title), week: differenceInCalendarWeeks(parseISO(task.dueDate.slice(0, 10)), first, { weekStartsOn: 1 }) }))
    .filter((item) => item.week < maxWeeks)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  if (!items.length) return [];
  const count = Math.max(minWeeks, Math.max(...items.map((item) => item.week)) + 1);
  return Array.from({ length: count }, (_, index) => {
    const inWeek: WeekItem[] = items.filter((item) => item.week === index).map(({ id, title, course, dueDate, kind }) => ({ id, title, course, dueDate, kind }));
    return { start: format(addWeeks(first, index), "yyyy-MM-dd"), items: inWeek, load: inWeek.reduce((sum, item) => sum + weight[item.kind], 0) };
  });
}

/** The heaviest week (the first, on a tie). */
export function busiestWeek(weeks: Week[]) {
  return weeks.reduce((best, week, index) => (week.load > weeks[best].load ? index : best), 0);
}

export function weekName(week: Week, index: number) {
  if (index === 0) return "This week";
  if (index === 1) return "Next week";
  return `Week of ${format(parseISO(week.start), "MMM d")}`;
}

/** The dates a week covers, for screen readers: "December 14 to 20". */
export function weekSpan(week: Week) {
  const start = parseISO(week.start);
  const end = addDays(start, 6);
  return `${format(start, "MMMM d")} to ${format(end, start.getMonth() === end.getMonth() ? "d" : "MMMM d")}`;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
/** "2 exams, a project and 3 assignments", or "Nothing due". */
export function weekSummary(week: Week) {
  const count = (kind: WeekItem["kind"]) => week.items.filter((item) => item.kind === kind).length;
  const parts = [
    count("exam") && plural(count("exam"), "exam"),
    count("project") && plural(count("project"), "project"),
    count("paper") && plural(count("paper"), "paper"),
    count("work") && plural(count("work"), week.items.length === count("work") ? "assignment" : "other assignment"),
  ].filter((part): part is string => Boolean(part));
  if (!parts.length) return "Nothing due";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
