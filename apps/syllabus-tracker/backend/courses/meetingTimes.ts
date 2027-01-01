/**
 * When a class meets, as the setup's class-times step collects it: weekdays (Monday = 0) and a
 * start and end on the 24-hour clock. Stored the way the course form and the desktop read it.
 */
export type MeetingTime = { id: string; days: number[]; start: string; end: string };

export const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const stored = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const weekdayNumbers: Record<string, number> = {
  mon: 0, monday: 0, tue: 1, tues: 1, tuesday: 1, wed: 2, wednesday: 2,
  thu: 3, thurs: 3, thursday: 3, fri: 4, friday: 4, sat: 5, saturday: 5, sun: 6, sunday: 6,
};
/** "Mon Wed", "MW", "TTh" or "TuTh" → weekdays (Monday = 0, Sunday = 6). Anything ambiguous → none. */
export function courseDays(value: string) {
  const compact: Record<string, number[]> = { mwf: [0, 2, 4], mw: [0, 2], tth: [1, 3], tuth: [1, 3], tr: [1, 3] };
  if (compact[value.toLowerCase()]) return compact[value.toLowerCase()];
  const tokens = value.toLowerCase().split(/[\s,/;&]+/).filter(Boolean);
  // Free-form strings are accepted by the original form. Ignore ambiguous schedules.
  return tokens.length && tokens.every((token) => token in weekdayNumbers) ? tokens.map((token) => weekdayNumbers[token]) : [];
}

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

const isDays = (days: unknown): days is number[] => Array.isArray(days) && days.every((day) => Number.isInteger(day) && day >= 0 && day < stored.length);
const sortedDays = (days: number[]) => [...new Set(days)].sort((a, b) => a - b);

/** For the server: only well-formed times for real course ids get through. */
export function cleanMeetingTimes(input: unknown): MeetingTime[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 20).flatMap((item): MeetingTime[] => {
    if (typeof item !== "object" || item === null) return [];
    const { id, days, start, end } = item as Record<string, unknown>;
    if (typeof id !== "string" || !uuid.test(id) || typeof start !== "string" || typeof end !== "string" || !isDays(days)) return [];
    const time = { id, days: sortedDays(days), start, end };
    return meetingProblem(time) ? [] : [time];
  });
}

/**
 * A class typed in during setup, or brought in from a classmate's invite link: its code, a name if
 * there is one, when it meets if that's known, and (from an invite) the professor.
 */
export type NewClass = { code: string; title: string; days: number[]; start: string; end: string; professor?: string };

/** " cs146 " → "CS 146", the way SJSU writes it. */
export function classCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, " ").replace(/^([A-Z]+)(\d)/, "$1 $2");
}
export function newClassProblem(item: NewClass): string | null {
  const code = classCode(item.code);
  if (!code) return "Add the class code, like CS 146.";
  if (code.length > 20) return "Keep the code short, like CS 146.";
  if (item.title.trim().length > 80) return "Keep the name under 80 characters.";
  return isBlank(item) ? null : meetingProblem(item);
}
/** For the server: at most 12 classes, each with a code, and times only when they're whole. */
export function cleanNewClasses(input: unknown): NewClass[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 12).flatMap((item): NewClass[] => {
    if (typeof item !== "object" || item === null) return [];
    const { code, title, days, start, end, professor } = item as Record<string, unknown>;
    if (typeof code !== "string" || typeof title !== "string" || typeof start !== "string" || typeof end !== "string" || !isDays(days)) return [];
    const taught = typeof professor === "string" ? professor.trim().slice(0, 80) : "";
    const added: NewClass = { code: classCode(code), title: title.trim(), days: sortedDays(days), start, end, ...(taught ? { professor: taught } : {}) };
    return newClassProblem(added) ? [] : [added];
  });
}
