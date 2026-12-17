"use client";
import { countStep } from "./actions";
import { campusDay, markCounted, type FunnelStep } from "./steps";

const recordKey = "4pointo.counted";

/**
 * Counts a step from this browser once per `mark`: by default once a day, so reloads and repeat
 * visits that day don't add up. Only built apps count; the server decides whether this one is live.
 */
export function countOnce(step: FunnelStep, { source = "", mark = campusDay() }: { source?: string; mark?: string } = {}) {
  if (process.env.NODE_ENV !== "production") return;
  try {
    const record = JSON.parse(localStorage.getItem(recordKey) ?? "{}") as Record<string, string>;
    const next = markCounted(record && typeof record === "object" ? record : {}, `${step}:${source}`, mark);
    if (!next) return;
    localStorage.setItem(recordKey, JSON.stringify(next));
  } catch { return; }
  countStep(step, source).catch(() => {});
}
