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
 * The morning reminder: what's due today, an exam in the next few days, and late work. What's due
 * tomorrow is the evening reminder's. Nothing worth saying means no notification at all.
 */
export function morningReminder(tasks: ReminderTask[], today: string): Reminder | null {
  const due = (days: number) => tasks.filter((task) => daysUntil(task.due, today) === days);
  const late = tasks.filter((task) => { const days = daysUntil(task.due, today); return days < 0 && days >= -3; });
  const dueToday = due(0);
  const exam = tasks.find((task) => { const days = daysUntil(task.due, today); return days >= 1 && days <= 4 && isExam(task.title); });
  const examLine = exam ? `${exam.title} is ${examDay(exam, today)}.` : "";
  const lateLine = late.length ? `${late.length} still late.` : "";

  if (dueToday.length) {
    return { title: `${dueToday.length} due today`, body: [`${names(dueToday)}.`, examLine, lateLine].filter(Boolean).join(" ") };
  }
  if (exam) return { title: `${exam.title} is ${examDay(exam, today)}`, body: [exam.course ? `${exam.course}.` : "", "Nothing else due today.", lateLine].filter(Boolean).join(" ") };
  if (late.length) return { title: `${late.length} late`, body: `${names(late)}.` };
  return null;
}

/**
 * The evening reminder, the night before: what's due tomorrow, led by an exam if there is one, and
 * an exam later in the week. Nothing due tomorrow means no notification.
 */
export function eveningReminder(tasks: ReminderTask[], today: string): Reminder | null {
  const tomorrow = tasks.filter((task) => daysUntil(task.due, today) === 1);
  if (!tomorrow.length) return null;
  const exam = tomorrow.find((task) => isExam(task.title));
  if (exam) {
    const others = tomorrow.filter((task) => task !== exam);
    return { title: `${exam.title} is tomorrow`, body: [exam.course ? `${exam.course}.` : "", others.length ? `Also due: ${names(others)}.` : "Nothing else due tomorrow."].filter(Boolean).join(" ") };
  }
  const later = tasks.find((task) => { const days = daysUntil(task.due, today); return days >= 2 && days <= 4 && isExam(task.title); });
  return { title: `${tomorrow.length} due tomorrow`, body: [`${names(tomorrow)}.`, later ? `${later.title} is ${examDay(later, today)}.` : ""].filter(Boolean).join(" ") };
}
