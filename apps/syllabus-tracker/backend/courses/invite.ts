/**
 * Class invite links: a student shares one of their classes, and a classmate who opens the link
 * can add it in one step. Everything the link needs is in the link itself (the code, the name, the
 * professor and when it meets), so nothing about the student who shared it is stored or sent.
 */
import { classCode, courseDays, meetingDays, meetingProblem, newClassProblem, type NewClass } from "./meetingTimes";

/** Weekdays in a link, Monday first. R is Thursday, the way SJSU's schedule writes it. */
const letters = ["M", "T", "W", "R", "F", "S"];
const clock = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type InviteCourse = { courseNumber: string; courseName: string; professorName: string; courseDays: string; courseStart: string; courseEnd: string };

/** The parts of a link, in order: class, name, prof, days, time. */
export function inviteParams(course: InviteCourse) {
  const code = classCode(course.courseNumber);
  const params = new URLSearchParams({ class: code });
  const name = course.courseName.trim();
  if (name && classCode(name) !== code) params.set("name", name.slice(0, 80));
  if (course.professorName.trim()) params.set("prof", course.professorName.trim().slice(0, 80));
  const days = courseDays(course.courseDays).filter((day) => day < letters.length);
  if (days.length && clock.test(course.courseStart) && clock.test(course.courseEnd) && course.courseEnd > course.courseStart) {
    params.set("days", [...new Set(days)].sort((a, b) => a - b).map((day) => letters[day]).join(""));
    params.set("time", `${course.courseStart.replace(":", "")}-${course.courseEnd.replace(":", "")}`);
  }
  return params;
}
/** "/join?class=CS+146&name=…", for one of the student's classes. */
export const inviteHref = (course: InviteCourse) => `/join?${inviteParams(course)}`;

type Query = Record<string, string | string[] | undefined> | URLSearchParams;
function read(query: Query, key: string) {
  const value = query instanceof URLSearchParams ? query.get(key) : query[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** The class a link describes, or null when it doesn't name one. Times that don't make sense are dropped, not the class. */
export function readInvite(query: Query): NewClass | null {
  const code = classCode(read(query, "class"));
  const title = read(query, "name").trim().slice(0, 80);
  const professor = read(query, "prof").trim().slice(0, 80);
  const days = [...new Set(read(query, "days").toUpperCase().split("").map((letter) => letters.indexOf(letter)))].filter((day) => day >= 0).sort((a, b) => a - b);
  const time = /^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(read(query, "time"));
  let invite: NewClass = { code, title, days, start: time ? `${time[1]}:${time[2]}` : "", end: time ? `${time[3]}:${time[4]}` : "", ...(professor ? { professor } : {}) };
  if (meetingProblem(invite)) invite = { ...invite, days: [], start: "", end: "" };
  return newClassProblem(invite) ? null : invite;
}

/** Waits on this device for the student to sign in or sign up; the desktop adds it after. */
export const pendingClassKey = "4pointo.pending-class";

/** The link's parts for a class read back from a link, for its preview image. */
export function classInviteParams(item: NewClass) {
  return inviteParams({ courseNumber: item.code, courseName: item.title, professorName: item.professor ?? "", courseDays: meetingDays(item.days), courseStart: item.start, courseEnd: item.end });
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clockLabel = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
};
/** "Mon, Wed · 10:00–11:15 AM", or "" when the link has no times. */
export function inviteWhen(item: NewClass) {
  if (!item.days.length || !item.start) return "";
  const [from, to] = [clockLabel(item.start), clockLabel(item.end)];
  const span = from.slice(-2) === to.slice(-2) ? `${from.slice(0, -3)}–${to}` : `${from}–${to}`;
  return `${item.days.map((day) => weekdays[day]).join(", ")} · ${span}`;
}
/** "Elena Rivera" from "Prof. Elena Rivera", so the page can say "Prof." once. */
export const professorName = (value: string) => value.replace(/^(prof\.?|professor|dr\.?)\s+/i, "");
