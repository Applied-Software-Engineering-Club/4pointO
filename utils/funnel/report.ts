/** The numbers page's arithmetic: totals per step, each step against the one before, invites by class, and recent days. */
import { addDays, format, parseISO } from "date-fns";
import { isFunnelStep, type FunnelStep } from "./steps";

export type FunnelRow = { day: string; step: FunnelStep; source: string; count: number };

/** The path a new student takes, in order. Invites are counted beside it. */
export const funnelOrder = ["visit", "sample", "signup", "setup", "return"] as const satisfies readonly FunnelStep[];
export const stepLabels: Record<FunnelStep, string> = {
  visit: "Visited",
  sample: "Looked around the sample",
  signup: "Signed up",
  setup: "Finished setup",
  return: "Came back in their first week",
  invite_view: "Invite links opened",
  invite_added: "Classes added from invites",
};

/** Rows from the database, kept only if they're shaped right. */
export function cleanRows(input: unknown): FunnelRow[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((row): FunnelRow[] => {
    if (typeof row !== "object" || row === null) return [];
    const { day, step, source, count } = row as Record<string, unknown>;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(day) || !isFunnelStep(step) || !Number.isFinite(Number(count))) return [];
    return [{ day: day.slice(0, 10), step, source: typeof source === "string" ? source : "", count: Math.max(0, Math.round(Number(count))) }];
  });
}

export function summarize(rows: FunnelRow[], today: string, recentDays = 14) {
  const total = (step: FunnelStep) => rows.filter((row) => row.step === step).reduce((sum, row) => sum + row.count, 0);
  const funnel = funnelOrder.map((step, index) => {
    const count = total(step);
    const before = index ? total(funnelOrder[index - 1]) : null;
    return { step, label: stepLabels[step], count, ofBefore: before ? Math.round((count / before) * 100) : null };
  });
  const classes = new Map<string, { code: string; opened: number; added: number }>();
  for (const row of rows) {
    if ((row.step !== "invite_view" && row.step !== "invite_added") || !row.source) continue;
    const entry = classes.get(row.source) ?? { code: row.source, opened: 0, added: 0 };
    if (row.step === "invite_view") entry.opened += row.count; else entry.added += row.count;
    classes.set(row.source, entry);
  }
  const days = Array.from({ length: recentDays }, (_, index) => format(addDays(parseISO(today), -index), "yyyy-MM-dd")).map((day) => ({
    day,
    counts: Object.fromEntries([...funnelOrder, "invite_view" as const].map((step) => [step, rows.filter((row) => row.day === day && row.step === step).reduce((sum, row) => sum + row.count, 0)])) as Record<FunnelStep, number>,
  }));
  return {
    funnel,
    invites: { opened: total("invite_view"), added: total("invite_added"), classes: [...classes.values()].sort((a, b) => b.opened - a.opened || b.added - a.added || a.code.localeCompare(b.code)).slice(0, 10) },
    days,
  };
}

/** Made-up numbers for the local demo, so the page can be seen and tested without the database. */
export function sampleFunnel(today: string): FunnelRow[] {
  const codes = ["CS 146", "MATH 129A", "STAT 95", "CS 147"];
  return Array.from({ length: 30 }, (_, index) => {
    const day = format(addDays(parseISO(today), -index), "yyyy-MM-dd");
    const visits = 40 + ((index * 37) % 50);
    const signups = Math.round(visits * 0.22);
    const setups = Math.round(signups * 0.7);
    const code = codes[index % codes.length];
    return [
      { day, step: "visit" as const, source: "", count: visits },
      { day, step: "sample" as const, source: "", count: Math.round(visits * 0.55) },
      { day, step: "signup" as const, source: "", count: signups },
      { day, step: "setup" as const, source: "", count: setups },
      { day, step: "return" as const, source: "", count: Math.round(setups * 0.6) },
      { day, step: "invite_view" as const, source: code, count: 3 + (index % 5) },
      { day, step: "invite_added" as const, source: code, count: 1 + (index % 3) },
    ];
  }).flat();
}
