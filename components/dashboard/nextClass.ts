/** Which class is next (or on now), from the weekly class times and the time on campus. */
import type { DashboardData } from "./model";

/** One weekly meeting of a class. `day`: Monday = 0. `start` and `end`: minutes after midnight. */
export type ClassSlot = { day: number; start: number; end: number; title: string; code: string; professor: string; location: string };

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function clockLabel(value: number) {
  return `${Math.floor(value / 60) % 12 || 12}:${String(value % 60).padStart(2, "0")} ${value >= 720 ? "PM" : "AM"}`;
}
/** "10:00–11:15 AM", or "11:30 AM–12:45 PM" when it crosses noon. */
function span(start: number, end: number) {
  const [from, to] = [clockLabel(start), clockLabel(end)];
  return from.slice(-2) === to.slice(-2) ? `${from.slice(0, -3)}–${to}` : `${from}–${to}`;
}

/**
 * The class on right now, or else the next one to start, counting from `day` at `minute`.
 * Its label says when: "On now", "Up next · Today", "Up next · Tomorrow" or the weekday.
 */
export function nextClassFrom(slots: ClassSlot[], day: number, minute: number): DashboardData["nextClass"] {
  const now = day * 1440 + minute;
  const week = 7 * 1440;
  const ranked = slots
    .map((slot) => {
      const start = slot.day * 1440 + slot.start;
      const end = slot.day * 1440 + slot.end;
      const on = now >= start && now < end;
      return { slot, on, wait: on ? 0 : (start - now + week) % week };
    })
    .sort((a, b) => a.wait - b.wait);
  const next = ranked[0];
  if (!next) return null;
  const daysAway = Math.floor((minute + next.wait) / 1440);
  const status = next.on ? "On now" : daysAway === 0 ? "Up next · Today" : daysAway === 1 ? "Up next · Tomorrow" : `Up next · ${weekdays[next.slot.day]}`;
  return { title: next.slot.title, code: next.slot.code, professor: next.slot.professor, location: next.slot.location, time: span(next.slot.start, next.slot.end), status };
}
