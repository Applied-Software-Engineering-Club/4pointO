/**
 * Reads what a student needs out of syllabus text: course details, how the grade is weighted,
 * the letter cutoffs, and every dated exam or deadline. Rules only, no network.
 */
export type SyllabusFields = {
  courseNumber: string;
  courseName: string;
  courseDays: string;
  courseStart: string;
  courseEnd: string;
  officeHoursDays: string;
  officeHoursStart: string;
  officeHoursEnd: string;
  professorName: string;
  professorEmail: string;
  prerequisites: string;
};
export type GradingItem = { name: string; weight: number };
export type GradeCutoff = { letter: string; min: number };
export type SyllabusDate = { title: string; date: string; kind: "exam" | "project" | "quiz" | "assignment" };
export type ParsedSyllabus = SyllabusFields & {
  term: string;
  grading: GradingItem[];
  cutoffs: GradeCutoff[];
  dates: SyllabusDate[];
};

const emptyFields = (): SyllabusFields => ({
  courseNumber: "", courseName: "", courseDays: "", courseStart: "", courseEnd: "",
  officeHoursDays: "", officeHoursStart: "", officeHoursEnd: "", professorName: "", professorEmail: "", prerequisites: "",
});

function clean(value: string) {
  return value.replace(/ /g, " ").replace(/\s+/g, " ").trim();
}

function labeled(text: string, label: RegExp) {
  const match = text.match(new RegExp(`^\\s*(?:${label.source})\\s*[:\\-–]\\s*(.+)$`, "im"));
  return match ? clean(match[match.length - 1] ?? "") : "";
}

function timeRange(value: string) {
  const match = value.match(/([A-Za-z]+(?:\s*(?:[-/&]|and)\s*[A-Za-z]+)+).*?(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\s*([ap]m)?/i);
  if (!match) return { days: "", start: "", end: "" };
  const ampm = match[4]?.toLowerCase() ?? "am";
  const clock = (raw: string) => {
    let hour = Number(raw.split(":")[0]);
    const minute = Number(raw.split(":")[1]);
    if (ampm === "pm" && hour !== 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  };
  return { days: match[1], start: clock(match[2]), end: clock(match[3]) };
}

function courseFields(text: string): SyllabusFields {
  const fields = emptyFields();
  const header = text.match(/(?:^|\n)\s*([^\n]{3,100}?)\s*\n\s*([A-Z]{2,5}\s*\d{1,3}[A-Z]?)\s*\n/i);
  if (header) {
    fields.courseName = clean(header[1]);
    fields.courseNumber = clean(header[2]);
  }
  if (!fields.courseNumber) {
    // Many syllabi lead with "CS 146: Data Structures and Algorithms" on one line.
    const inline = text.match(/^\s*([A-Z]{2,5}\s?\d{1,3}[A-Z]?)\s*[:\-–]\s*([^\n]{3,90})$/m);
    if (inline) { fields.courseNumber = clean(inline[1]); fields.courseName = clean(inline[2]); }
  }
  const meeting = timeRange(labeled(text, /(?:class|course)\s+(?:meeting(?:\s+time)?s?|timing)|meeting times?/i));
  fields.courseDays = meeting.days;
  fields.courseStart = meeting.start;
  fields.courseEnd = meeting.end;
  const officeHours = timeRange(labeled(text, /office hours?|student hours?|availability/i));
  fields.officeHoursDays = officeHours.days;
  fields.officeHoursStart = officeHours.start;
  fields.officeHoursEnd = officeHours.end;
  fields.professorName = labeled(text, /instructor(?:s)?|professor(?:s)?|faculty/i);
  fields.professorEmail = text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] ?? "";
  fields.prerequisites = labeled(text, /prerequisite(?:\(s\)|s)?|required background/i);
  return fields;
}

/** "Homework (6) ........ 20%" or "Final Exam | 30 %": a named share of the grade on one line. */
function grading(lines: string[]): GradingItem[] {
  const found: { line: number; name: string; weight: number }[] = [];
  lines.forEach((raw, line) => {
    const text = clean(raw);
    const after = text.match(/^([A-Za-z].{1,60}?)[\s.:|–-]*\(?\s*(\d{1,2}(?:\.\d+)?|100)\s*%\s*\)?$/);
    const before = after ? null : text.match(/^(\d{1,2}(?:\.\d+)?|100)\s*%\s*[-–:|]?\s*([A-Za-z].{1,60})$/);
    const rawName = after?.[1] ?? before?.[2];
    if (!rawName) return;
    // "Midterms (2 x 15%)" → "Midterms"; trailing dots and separators go too.
    const name = clean(rawName.replace(/\([^)]*\d[^)]*\)/g, "").replace(/[.\s:|–-]+$/, ""));
    const weight = Number(after?.[2] ?? before?.[1]);
    if (!/^[A-Za-z][A-Za-z0-9 &/,'+-]*$/.test(name) || name.length > 48) return;
    if (!name || weight <= 0 || weight > 100 || /\b(late|penalty|deduct|attendance policy|extra credit)\b/i.test(name)) return;
    found.push({ line, name, weight });
  });
  // The breakdown is a run of nearby lines; pick the run whose weights come closest to 100%.
  const runs: typeof found[] = [];
  for (const item of found) {
    const run = runs.at(-1);
    if (run && item.line - run[run.length - 1].line <= 4) run.push(item);
    else runs.push([item]);
  }
  const best = runs.filter((run) => run.length >= 2)
    .map((run) => ({ run, gap: Math.abs(100 - run.reduce((sum, item) => sum + item.weight, 0)) }))
    .sort((a, b) => a.gap - b.gap)[0];
  if (!best || best.gap > 15) return [];
  const seen = new Set<string>();
  return best.run.filter((item) => !seen.has(item.name.toLowerCase()) && seen.add(item.name.toLowerCase())).slice(0, 12).map(({ name, weight }) => ({ name, weight }));
}

/** "A 93–100", "A-: 90% and above", "93 - 100 A". */
function cutoffs(lines: string[]): GradeCutoff[] {
  const letters = new Map<string, number>();
  for (const raw of lines) {
    const text = clean(raw);
    // Letter-first ("A 93-100") wins; number-first ("93-100 A") is only read on lines without it.
    const letterFirst = [...text.matchAll(/(?:^|[\s,;|])([A-D][+-]?|F)\s*[:=]?\s*(\d{2}(?:\.\d+)?)\s*%?\s*(?:[-–]|to|and above|or (?:above|higher)|\+)/g)];
    if (letterFirst.length) letterFirst.forEach((match) => letters.set(match[1], Number(match[2])));
    else for (const match of text.matchAll(/(\d{2}(?:\.\d+)?)\s*%?\s*[-–]\s*\d{2,3}(?:\.\d+)?\s*%?\s*[:=]?\s*([A-D][+-]?|F)(?=$|[\s,;|])/g)) letters.set(match[2], Number(match[1]));
  }
  const list = [...letters].map(([letter, min]) => ({ letter, min })).filter((item) => item.min >= 40 && item.min <= 100).sort((a, b) => b.min - a.min);
  // Only trust a real scale: at least three letters, getting lower as the letters do.
  return list.length >= 3 ? list : [];
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const dueWords = /\b(exam|midterm|final|quiz|project|homework|hw\s?\d*|assignment|lab\s?\d*|paper|essay|presentation|report|due|deliverable|milestone)\b/i;

function kindOf(title: string): SyllabusDate["kind"] {
  if (/\b(exam|midterm)\b/i.test(title) || /^final\b(?!\s+(project|report|paper|essay|presentation))/i.test(title)) return "exam";
  if (/\bquiz\b/i.test(title)) return "quiz";
  if (/\b(project|presentation|milestone|deliverable|paper|essay|report)\b/i.test(title)) return "project";
  return "assignment";
}

function term(text: string) {
  const match = text.match(/\b(Spring|Summer|Fall|Winter)\s+(20\d{2})\b/i);
  return match ? `${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()} ${match[2]}` : "";
}

/** Fall dates belong to the term's year; a Spring syllabus that mentions December means the year before. */
function yearFor(month: number, termName: string, today: Date) {
  const [season, year] = termName.split(" ");
  if (year) return season === "Spring" && month >= 10 ? Number(year) - 1 : Number(year);
  const current = today.getFullYear();
  return month < today.getMonth() - 4 ? current + 1 : current;
}

function dates(lines: string[], termName: string, today: Date): SyllabusDate[] {
  const out: SyllabusDate[] = [];
  const seen = new Set<string>();
  const monthName = new RegExp(`\\b(${months.join("|")})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(20\\d{2}))?\\b`, "i");
  const numeric = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/;
  for (const raw of lines) {
    const text = clean(raw);
    if (!dueWords.test(text) || text.length > 160) continue;
    let month = -1, day = 0, year = 0, matched = "";
    const named = text.match(monthName);
    const number = text.match(numeric);
    if (named) { month = months.indexOf(named[1].slice(0, 3).toLowerCase()); day = Number(named[2]); year = Number(named[3] ?? 0); matched = named[0]; }
    else if (number) { month = Number(number[1]) - 1; day = Number(number[2]); year = Number(number[3] ?? 0); if (year && year < 100) year += 2000; matched = number[0]; }
    if (month < 0 || month > 11 || day < 1 || day > 31) continue;
    const date = new Date(Date.UTC(year || yearFor(month, termName, today), month, day));
    if (date.getUTCDate() !== day) continue;
    const title = clean(text.replace(matched, " ")
      .replace(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?/gi, " ")
      .replace(/\b\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?/gi, " ")
      .replace(/^\s*week\s*\d+\b/i, " ")
      .replace(/\s*[,:|–-]\s*(?=[,:|–-]|$)/g, "")
      .replace(/^[\s,:|–-]+|[\s,:|–-]+$/g, "")).slice(0, 80);
    if (!title || !dueWords.test(title)) continue;
    const iso = date.toISOString().slice(0, 10);
    const key = `${title.toLowerCase()}|${iso}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ title, date: iso, kind: kindOf(title) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40);
}

export function parseSyllabus(text: string, today = new Date()): ParsedSyllabus {
  const normalized = text.normalize("NFKC");
  const lines = normalized.split(/\r?\n/);
  const termName = term(normalized);
  return { ...courseFields(normalized), term: termName, grading: grading(lines), cutoffs: cutoffs(lines), dates: dates(lines, termName, today) };
}
