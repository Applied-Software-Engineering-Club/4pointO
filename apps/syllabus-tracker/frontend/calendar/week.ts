/** The calendar's week: which days it covers, and the student's classes and events placed on them. */
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import type { UserCourse } from "../../backend/courses/userCourse";
import { courseDays } from "../../backend/courses/meetingTimes";
import type { ScheduleEvent } from "../../backend/schedule/scheduleEvent";

const key = (date: Date) => format(date, "yyyy-MM-dd");
export const shiftDay = (day: string, by: number) => key(addDays(parseISO(day), by));
/** The seven days around `day`, Monday first, like the desktop. */
export function weekOf(day: string) {
  const monday = startOfWeek(parseISO(day), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) => key(addDays(monday, index)));
}
/** "Oct 19 – 25", "Oct 26 – Nov 1"; the year only when it isn't this one. */
export function weekLabel(days: string[], today: string) {
  const first = parseISO(days[0]);
  const last = parseISO(days[6]);
  const label = `${format(first, "MMM d")} – ${format(last, first.getMonth() === last.getMonth() ? "d" : "MMM d")}`;
  return days[0].slice(0, 4) === today.slice(0, 4) && days[6].slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${days[6].slice(0, 4)}`;
}
/** 600 → "10:00 AM". */
export function clockTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

/** Something at a time on a weekday (Monday = 0). Everything here repeats weekly. */
export type Block = { id: string; title: string; detail: string; col: number; start: number; end: number; color: string } & (
  | { kind: "class"; course: UserCourse }
  | { kind: "event"; event: ScheduleEvent }
);
export const classColor = "#1d4ed8";

function minutes(value: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
/** When a class meets, or null when that isn't known well enough to draw. */
export function classTimes(course: UserCourse) {
  const days = [...new Set(courseDays(course.courseDays))];
  const start = minutes(course.courseStart);
  const end = minutes(course.courseEnd);
  return days.length && start !== null && end !== null && end > start ? { days, start, end } : null;
}
export function blocksFor(courses: UserCourse[], events: ScheduleEvent[]): Block[] {
  return [
    ...courses.flatMap((course) => {
      const times = classTimes(course);
      return times ? times.days.map((col): Block => ({
        id: `class-${course.id}-${col}`, kind: "class", course, title: course.courseNumber, detail: course.courseName, col, start: times.start, end: times.end, color: classColor,
      })) : [];
    }),
    // Events count days from Sunday.
    ...events.map((event): Block => ({ id: event.id, kind: "event", event, title: event.title, detail: "", col: (event.day + 6) % 7, start: event.start, end: event.end, color: event.color })),
  ].sort((a, b) => a.col - b.col || a.start - b.start || a.end - b.end);
}
/** 8 AM to 9 PM, stretched to whole hours when a class falls outside. */
export function hoursFor(blocks: Block[]) {
  return {
    from: Math.floor(Math.min(8 * 60, ...blocks.map((block) => block.start)) / 60) * 60,
    to: Math.ceil(Math.max(21 * 60, ...blocks.map((block) => block.end)) / 60) * 60,
  };
}
