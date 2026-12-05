/**
 * When a class meets, as the setup's class-times step collects it: weekdays (Monday = 0) and a
 * start and end on the 24-hour clock. Stored the way the course form and the desktop read it.
 */
export type MeetingTime = { id: string; days: number[]; start: string; end: string };

export const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const stored = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** [0, 2] → "Mon Wed", which the desktop's schedule reads back as Monday and Wednesday. */
export function meetingDays(days: number[]) {
  return [...new Set(days)].sort((a, b) => a - b).map((day) => stored[day]).join(" ");
}

/** Untouched rows are left out. A row that's partly filled in is a mistake worth pointing at. */
export function isBlank(time: Omit<MeetingTime, "id">) {
  return !time.days.length && !time.start && !time.end;
}
export function meetingProblem(time: Omit<MeetingTime, "id">): string | null {
  if (!time.days.length) return "Pick the days it meets.";
  if (!clock.test(time.start) || !clock.test(time.end)) return "Add when it starts and ends.";
  if (time.end <= time.start) return "It has to end after it starts.";
  return null;
}

/** For the server: only well-formed times for real course ids get through. */
export function cleanMeetingTimes(input: unknown): MeetingTime[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 20).flatMap((item): MeetingTime[] => {
    if (typeof item !== "object" || item === null) return [];
    const { id, days, start, end } = item as Record<string, unknown>;
    if (typeof id !== "string" || !uuid.test(id) || typeof start !== "string" || typeof end !== "string") return [];
    if (!Array.isArray(days) || !days.every((day) => Number.isInteger(day) && day >= 0 && day < stored.length)) return [];
    const time = { id, days: [...new Set(days as number[])].sort((a, b) => a - b), start, end };
    return meetingProblem(time) ? [] : [time];
  });
}
