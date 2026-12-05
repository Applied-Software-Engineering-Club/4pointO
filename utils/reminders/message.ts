import { daysUntil, isExam } from "../../components/dashboard/deadlines";

/** One open assignment, as the reminder job gets it. */
export type ReminderTask = { title: string; course: string | null; due: string };
export type Reminder = { title: string; body: string };

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function names(tasks: ReminderTask[]) {
  const label = (task: ReminderTask) => (task.course ? `${task.title} (${task.course})` : task.title);
  if (tasks.length <= 2) return tasks.map(label).join(" and ");
  return `${label(tasks[0])}, ${label(tasks[1])} and ${tasks.length - 2} more`;
}

function examDay(task: ReminderTask, today: string) {
  const days = daysUntil(task.due, today);
  return days === 1 ? "tomorrow" : `on ${weekdays[new Date(`${task.due.slice(0, 10)}T12:00:00`).getDay()]}`;
}

/**
 * The morning reminder: what's due today, or else tomorrow, and an exam in the next few days.
 * Nothing worth saying (a clear day, a quiet week) means no notification at all.
 */
export function morningReminder(tasks: ReminderTask[], today: string): Reminder | null {
  const due = (days: number) => tasks.filter((task) => daysUntil(task.due, today) === days);
  const late = tasks.filter((task) => { const days = daysUntil(task.due, today); return days < 0 && days >= -3; });
  const dueToday = due(0), dueTomorrow = due(1);
  const exam = tasks.find((task) => { const days = daysUntil(task.due, today); return days >= 1 && days <= 4 && isExam(task.title); });
  const examLine = exam ? `${exam.title} is ${examDay(exam, today)}.` : "";
  const lateLine = late.length ? `${late.length} still late.` : "";

  if (dueToday.length) {
    return { title: `${dueToday.length} due today`, body: [`${names(dueToday)}.`, examLine, lateLine].filter(Boolean).join(" ") };
  }
  if (dueTomorrow.length) {
    const rest = examLine && !dueTomorrow.includes(exam!) ? examLine : "";
    return { title: `Nothing due today · ${dueTomorrow.length} tomorrow`, body: [`${names(dueTomorrow)}.`, rest, lateLine].filter(Boolean).join(" ") };
  }
  if (exam) return { title: `${exam.title} is ${examDay(exam, today)}`, body: [exam.course ? `${exam.course}. ` : "", "Nothing else due today or tomorrow.", lateLine ? ` ${lateLine}` : ""].join("") };
  if (late.length) return { title: `${late.length} late`, body: `${names(late)}.` };
  return null;
}
