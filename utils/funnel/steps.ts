/**
 * The signup funnel, counted as totals per day (see the funnel_counts migration). Nothing here
 * identifies anyone: a browser remembers which steps it has already counted, so a reload doesn't
 * count twice, and the server keeps only the totals.
 */
import { differenceInCalendarDays, parseISO } from "date-fns";

export const funnelSteps = ["visit", "sample", "signup", "setup", "return", "invite_view", "invite_added"] as const;
export type FunnelStep = (typeof funnelSteps)[number];
export const isFunnelStep = (value: unknown): value is FunnelStep => funnelSteps.includes(value as FunnelStep);

/** Today on campus, "2026-12-16". */
export function campusDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** The browser's record with `id` marked, or null when it was already marked the same way (so: don't count). */
export function markCounted(record: Record<string, string>, id: string, mark: string): Record<string, string> | null {
  return record[id] === mark ? null : { ...record, [id]: mark };
}

/** Came back within a week: on a later day than they joined, at most seven days after. */
export function isReturnVisit(joined: string, today: string) {
  const days = differenceInCalendarDays(parseISO(today), parseISO(joined));
  return days >= 1 && days <= 7;
}
