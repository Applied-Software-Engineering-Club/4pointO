/** Reads one typed line, "Lab 5 CS 147 Fri 5pm", into a title, a class and a due date. */
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";

export type QuickCourse = { id: string; code: string };
/** `skip` leaves a kind alone: the student cleared it, so its words belong to the title. */
export type QuickOptions = { today: string; courses: QuickCourse[]; skip?: { course?: boolean; date?: boolean } };
export type QuickAdd = { title: string; courseId: string | null; dueDate: string | null };

type Found = { start: number; end: number };
const key = (date: Date) => format(date, "yyyy-MM-dd");
const plus = (today: string, days: number) => key(addDays(parseISO(today), days));
const monday = (today: string) => startOfWeek(parseISO(today), { weekStartsOn: 1 });

export const tomorrow = (today: string) => plus(today, 1);
/** The Monday after this week. */
export const nextWeek = (today: string) => key(addDays(monday(today), 7));

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const weekdays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const monthName = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const weekdayName = "(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)";
const dayNumber = "(\\d{1,2})(?:st|nd|rd|th)?";

/** A real calendar day, or null. Without a year, a month long gone by means next year. */
function dated(today: string, month: number, day: number, year?: number): string | null {
  const make = (value: number) => {
    const date = new Date(value, month - 1, day);
    return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
  };
  if (year !== undefined) { const date = make(year < 100 ? 2000 + year : year); return date && key(date); }
  const now = parseISO(today);
  const date = make(now.getFullYear());
  if (date && differenceInCalendarDays(date, now) >= -180) return key(date);
  const later = make(now.getFullYear() + 1);
  return later && key(later);
}
const monthOf = (name: string) => months.indexOf(name.slice(0, 3)) + 1;

const dayPatterns: [string, (match: RegExpExecArray, today: string) => string | null][] = [
  ["(\\d{4})-(\\d{2})-(\\d{2})", ([, year, month, day], today) => dated(today, Number(month), Number(day), Number(year))],
  ["(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?", ([, month, day, year], today) => dated(today, Number(month), Number(day), year ? Number(year) : undefined)],
  [`${monthName} ${dayNumber}`, ([, month, day], today) => dated(today, monthOf(month), Number(day))],
  [`${dayNumber} ${monthName}`, ([, day, month], today) => dated(today, monthOf(month), Number(day))],
  ["in (\\d{1,2}|an?) (day|week)s?", ([, count, unit], today) => plus(today, (Number(count) || 1) * (unit === "week" ? 7 : 1))],
  ["next week", (_, today) => nextWeek(today)],
  [`(?:(next|this) )?${weekdayName}`, ([, which, name], today) => {
    const day = weekdays.indexOf(name.slice(0, 3));
    if (which === "next") return key(addDays(monday(today), 7 + day));
    const ahead = differenceInCalendarDays(addDays(monday(today), day), parseISO(today));
    // Someone who means today types "today".
    return plus(today, ahead > 0 || (ahead === 0 && which === "this") ? ahead : ahead + 7);
  }],
  ["(today|tonight|tomorrow|tmrw|tmr|tmw)", ([, word], today) => (word.startsWith("to") && word !== "tomorrow" ? today : tomorrow(today))],
];
const whole = (pattern: string) => new RegExp(`(?<![\\w/:-])${pattern.replaceAll(" ", "\\s+")}(?![\\w/:-])`, "gi");

/** The last day named, since the date usually comes at the end: "SAT prep fri" is due Friday. */
function findDay(text: string, today: string): (Found & { date: string }) | null {
  let last: (Found & { date: string }) | null = null;
  for (const [pattern, read] of dayPatterns) {
    for (const match of text.matchAll(whole(pattern))) {
      const lower = match.map((part) => part?.toLowerCase()) as unknown as RegExpExecArray;
      const date = read(lower, today);
      const end = match.index + match[0].length;
      if (date && (!last || end > last.end || (end === last.end && match.index < last.start))) last = { start: match.index, end, date };
    }
  }
  return last;
}

const clockTime = (hour: number, minute: string, half: string) => `${hour}${minute === "00" ? "" : `:${minute}`} ${half}`;
/** A time, as it reads in a title. `sure` is false for words and bare numbers that may just be part of the title. */
function findTime(text: string): (Found & { label: string; sure: boolean }) | null {
  const found: (Found & { label: string; sure: boolean })[] = [];
  const introduced = (index: number) => /(?:^|\s)(?:at|by|due|@)\s*$/i.test(text.slice(0, index));
  for (const match of text.matchAll(/(?<![\w:/])(1[0-2]|0?[1-9])(?::([0-5]\d))?\s?([ap])\.?m\b\.?/gi)) {
    found.push({ start: match.index, end: match.index + match[0].length, label: clockTime(Number(match[1]), match[2] ?? "00", `${match[3].toUpperCase()}M`), sure: true });
  }
  if (!found.length) for (const match of text.matchAll(/(?<![\w:/])([01]?\d|2[0-3]):([0-5]\d)(?![\w:])/g)) {
    const hour = Number(match[1]);
    // "5:30" on its own could be either half of the day, so it stays as typed.
    const label = hour > 12 ? clockTime(hour - 12, match[2], "PM") : hour === 0 ? clockTime(12, match[2], "AM") : match[0];
    found.push({ start: match.index, end: match.index + match[0].length, label, sure: introduced(match.index) });
  }
  if (!found.length) for (const match of text.matchAll(/\b(noon|midnight)\b/gi)) {
    found.push({ start: match.index, end: match.index + match[0].length, label: match[0].toLowerCase(), sure: introduced(match.index) });
  }
  return found.at(-1) ?? null;
}

/** "CS 147", "cs147" or "CS-147". The longest code wins, so "MATH 129A" isn't read as "MATH 129". */
function findCourse(text: string, courses: QuickCourse[]): (Found & { id: string }) | null {
  for (const course of [...courses].sort((a, b) => b.code.length - a.code.length)) {
    const parts = course.code.match(/[a-z]+|\d+/gi);
    if (!parts) continue;
    const match = new RegExp(`(?<![a-z0-9])${parts.join("[\\s-]*")}(?![a-z0-9])`, "i").exec(text);
    if (match) return { start: match.index, end: match.index + match[0].length, id: course.id };
  }
  return null;
}

/** Takes a find out of the line, with the words that led to it: "due on Friday", "for CS 147". */
function cut(text: string, { start, end }: Found) {
  const lead = /(?:(?:^|\s)(?:due|by|on|for|in|at|@):?)+\s*$/i.exec(text.slice(0, start));
  return `${text.slice(0, lead ? lead.index : start)} ${text.slice(end)}`;
}

export function parseQuickAdd(text: string, { today, courses, skip = {} }: QuickOptions): QuickAdd {
  let rest = text;
  const course = skip.course ? null : findCourse(rest, courses);
  if (course) rest = cut(rest, course);
  let dueDate: string | null = null;
  let time = "";
  if (!skip.date) {
    const day = findDay(rest, today);
    if (day) { rest = cut(rest, day); dueDate = day.date; }
    const at = findTime(rest);
    if (at && (day || at.sure)) { rest = cut(rest, at); dueDate ??= today; time = at.label; }
  }
  const title = rest.replace(/\s+/g, " ").replace(/\s+([,;])/g, "$1").replace(/[,;]+(?=[,;])/g, "").replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "");
  return { title: title && time ? `${title} (${time})` : title, courseId: course?.id ?? null, dueDate };
}
