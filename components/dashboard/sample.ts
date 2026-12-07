import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { emptyDashboard, type DashboardData } from "./model";
import { nextClassFrom, type ClassSlot } from "./nextClass";

/**
 * The sample student's desktop, moved to today, for visitors who haven't signed in. Every date
 * moves by the same number of days, and the weekly schedule turns with it, so "due today" and
 * the week's classes mean the same as on the sample's own day. "Up next" is the class that really
 * is next at `minute` (minutes after midnight on campus). Nothing here is ever saved anywhere.
 */
export function sampleFor(sample: DashboardData, today: string, minute: number, classes: ClassSlot[]): DashboardData {
  const days = differenceInCalendarDays(parseISO(today), parseISO(sample.date));
  const turn = ((days % 7) + 7) % 7;
  const move = (value: string) => format(addDays(parseISO(value), days), value.length <= 10 ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ss");
  return {
    ...sample,
    date: today,
    term: emptyDashboard(today).term,
    assignments: sample.assignments.map((task) => ({ ...task, dueDate: task.dueDate && move(task.dueDate) })),
    events: sample.events.map((event) => ({ ...event, day: (event.day + turn) % 7 })),
    nextClass: nextClassFrom(classes.map((slot) => ({ ...slot, day: (slot.day + turn) % 7 })), (parseISO(today).getDay() + 6) % 7, minute),
    signedIn: false,
    firstRun: false,
  };
}
