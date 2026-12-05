/**
 * Canvas calendar feeds. Every Canvas user has a private link (Calendar → Calendar Feed) to an
 * iCalendar file of their course events and assignment due dates. This reads the assignments out
 * of it. No Canvas login or API key is involved: the link itself is the credential, so it is
 * treated like one (validated tightly, fetched only from Canvas, never followed elsewhere).
 */

export const FEED_HELP = "Paste the link from Canvas: Calendar, then Calendar Feed.";
const NOT_RECOGNIZED = "Canvas didn't recognize that link. Copy it again from Calendar, then Calendar Feed.";
const UNREACHABLE = "Couldn't reach Canvas. Try again in a minute.";
const MAX_FEED_BYTES = 5_000_000;
const MAX_ROWS = 500;
const RECENT_DAYS = 14;

export type CanvasAssignment = { uid: string; title: string; course: string | null; dueDate: string };
export type CanvasImportRow = { canvas_uid: string; title: string; due_date: string; course_id: string | null };

/** The one shape of link we fetch: https, a Canvas host, the calendar feed path. Throws otherwise. */
export function canvasFeedUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim().replace(/^webcals?:\/\//i, "https://"));
  } catch {
    throw new Error(FEED_HELP);
  }
  const canvasHost = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.instructure\.com$/i.test(url.hostname);
  const feedPath = /^\/feeds\/calendars\/user_[A-Za-z0-9]{8,80}\.ics$/.test(url.pathname);
  if (url.protocol !== "https:" || !canvasHost || !feedPath || url.port || url.username || url.password) throw new Error(FEED_HELP);
  return `https://${url.hostname.toLowerCase()}${url.pathname}`;
}

/** Downloads a feed already checked by canvasFeedUrl. Never follows a redirect off Canvas. */
export async function fetchCanvasFeed(link: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(link, { redirect: "error", cache: "no-store", headers: { accept: "text/calendar" }, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new Error(UNREACHABLE);
  }
  if ([400, 401, 403, 404, 410].includes(response.status)) throw new Error(NOT_RECOGNIZED);
  if (!response.ok) throw new Error(UNREACHABLE);
  if (Number(response.headers.get("content-length")) > MAX_FEED_BYTES) throw new Error(UNREACHABLE);
  const text = await response.text();
  if (text.length > MAX_FEED_BYTES || !text.trimStart().startsWith("BEGIN:VCALENDAR")) throw new Error(NOT_RECOGNIZED);
  return text;
}

function unescape(value: string) {
  return value.replace(/\\([\\;,nN])/g, (_, char: string) => (char === "n" || char === "N" ? " " : char));
}

function pacificDate(value: string, params: string): string | null {
  const date = /^(\d{4})(\d{2})(\d{2})/.exec(value);
  if (!date) return null;
  // A time in UTC: the due date is the day it falls on in California, where SJSU sets deadlines.
  const utc = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (utc) {
    const [, y, mo, d, h, mi, s] = utc.map(Number);
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" })
      .format(new Date(Date.UTC(y, mo - 1, d, h, mi, s)));
  }
  // A plain date, or a local time (TZID): the date written is the date due.
  if (/VALUE=DATE/i.test(params) || /T\d{6}$/.test(value) || /^\d{8}$/.test(value)) return `${date[1]}-${date[2]}-${date[3]}`;
  return null;
}

/** The assignments in a feed. Course events (office hours, class meetings) are left out. */
export function parseCanvasFeed(ics: string): CanvasAssignment[] {
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const found: CanvasAssignment[] = [];
  let event: Record<string, { value: string; params: string }> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") { event = {}; continue; }
    if (line === "END:VEVENT") {
      const uid = event?.UID?.value ?? "";
      const due = event?.DTSTART ? pacificDate(event.DTSTART.value, event.DTSTART.params) : null;
      const summary = unescape(event?.SUMMARY?.value ?? "").replace(/\s+/g, " ").trim();
      if (/^event-assignment-[\w-]{1,80}$/.test(uid) && due && summary) {
        const split = /^(.*?)\s*\[([^[\]]+)\]$/.exec(summary);
        found.push({ uid, dueDate: due, title: (split?.[1] || summary).trim(), course: split ? split[2].trim() : null });
      }
      event = null;
      continue;
    }
    const property = event && /^([A-Z-]+)((?:;[^:]*)?):(.*)$/.exec(line);
    if (event && property) event[property[1]] = { params: property[2], value: property[3] };
  }
  return found;
}

/** `numbered` is false for a Canvas course without a course number, like a club or an orientation: likely not a class. */
export type CanvasCourse = { code: string; title: string; assignments: number; numbered: boolean };

const courseCode = /\b([A-Z]{2,5})\s*-?\s*(\d{1,3}[A-Z]{0,2})\b/;
const courseNoise = [/\([^)]*\)/g, /\bsec(?:tion)?\.?\s*\d+\b/gi, /\b(?:fall|spring|summer|winter)\s*\d{4}\b/gi, /\b\d{4}\s*(?:fall|spring|summer|winter)\b/gi];

/** "CS 146 (Section 02) Fall 2026" → CS 146; "CMPE-131-03 Software Engineering" → CMPE 131, Software Engineering. */
export function canvasCourseName(name: string): { code: string; title: string; numbered: boolean } {
  const match = courseCode.exec(name.toUpperCase());
  if (!match) {
    let plain = name;
    for (const noise of courseNoise) plain = plain.replace(noise, " ");
    plain = plain.replace(/\s+/g, " ").trim();
    // Course numbers hold 20 characters: cut at a word.
    const code = plain.length <= 20 ? plain : plain.slice(0, 21).replace(/\s+\S*$/, "") || plain.slice(0, 20);
    return { code, title: plain.slice(0, 120), numbered: false };
  }
  let title = name.slice(0, match.index) + " " + name.slice(match.index + match[0].length);
  for (const noise of courseNoise) title = title.replace(noise, " ");
  // What's left after the code: drop a section number ("-03") and the separators around it.
  title = title.replace(/^[\s\-–—:|·,]+/, "").replace(/^\d{1,3}(?=[\s\-–—:|·,]|$)/, "").replace(/^[\s\-–—:|·,]+|[\s\-–—:|·,]+$/g, "").replace(/\s+/g, " ").trim();
  return { code: `${match[1]} ${match[2]}`, title: title.slice(0, 120), numbered: true };
}

/**
 * The courses a feed's recent and upcoming assignments come from, for the student to pick their
 * classes. Feeds also carry every past semester, so old courses are left out.
 */
export function canvasCourses(assignments: CanvasAssignment[], today: string): CanvasCourse[] {
  const cutoff = daysBefore(today, RECENT_DAYS);
  const found = new Map<string, CanvasCourse>();
  for (const item of assignments) {
    if (!item.course || item.dueDate < cutoff) continue;
    const { code, title, numbered } = canvasCourseName(item.course);
    if (!code) continue;
    const known = found.get(code);
    if (known) { known.assignments += 1; if (!known.title) known.title = title; }
    else found.set(code, { code, title, assignments: 1, numbered });
  }
  return [...found.values()].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })).slice(0, 20);
}

/** The student's course a Canvas course name belongs to, by course number ("CS 146" in "CS 146 (Section 02) Fall 2026"). */
function matchCourse(canvasCourse: string, courses: { id: string; courseNumber: string }[]) {
  const name = canvasCourse.toUpperCase().replace(/\s+/g, "");
  let best: { id: string; length: number } | null = null;
  for (const course of courses) {
    const key = course.courseNumber.toUpperCase().replace(/\s+/g, "");
    if (!key) continue;
    for (let at = name.indexOf(key); at !== -1; at = name.indexOf(key, at + 1)) {
      const before = name[at - 1] ?? "", after = name[at + key.length] ?? "";
      if (/[A-Z0-9]/.test(before) || /[0-9]/.test(after)) continue;
      if (!best || key.length > best.length) best = { id: course.id, length: key.length };
    }
  }
  return best?.id ?? null;
}

function daysBefore(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

/** Rows for syllabus-todo-items: recent and upcoming assignments, matched to courses, one per Canvas assignment. */
export function canvasImportRows(assignments: CanvasAssignment[], courses: { id: string; courseNumber: string }[], today: string): CanvasImportRow[] {
  const cutoff = daysBefore(today, RECENT_DAYS);
  const seen = new Set<string>();
  const rows: CanvasImportRow[] = [];
  for (const item of assignments) {
    if (item.dueDate < cutoff || seen.has(item.uid)) continue;
    seen.add(item.uid);
    const courseId = item.course ? matchCourse(item.course, courses) : null;
    // Without a matching course, keep the course's name in the title so the assignment still says what it's for.
    const label = !courseId && item.course ? `${item.title} · ${item.course.replace(/\s*\(.*$/, "").trim()}` : item.title;
    rows.push({ canvas_uid: item.uid, title: label.slice(0, 200), due_date: item.dueDate, course_id: courseId });
  }
  return rows.slice(0, MAX_ROWS);
}
