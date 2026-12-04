import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { emptyDashboard, type DashboardData } from "./model";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/**
 * The sample student's desktop, moved to today, for visitors who haven't signed in. Every date
 * moves by the same number of days, and the weekly schedule turns with it, so "due today" and
 * "next class" mean the same as on the sample's own day. Nothing here is ever saved anywhere.
 */
export function sampleFor(sample: DashboardData, today: string): DashboardData {
  const days = differenceInCalendarDays(parseISO(today), parseISO(sample.date));
  const turn = ((days % 7) + 7) % 7;
  const move = (value: string) => format(addDays(parseISO(value), days), value.length <= 10 ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ss");
  return {
    ...sample,
    date: today,
    term: emptyDashboard(today).term,
    assignments: sample.assignments.map((task) => ({ ...task, dueDate: task.dueDate && move(task.dueDate) })),
    events: sample.events.map((event) => ({ ...event, day: (event.day + turn) % 7 })),
    nextClass: sample.nextClass && { ...sample.nextClass, status: `Up next · ${weekdays[(parseISO(today).getDay() + 6) % 7]}` },
    signedIn: false,
    firstRun: false,
  };
}
