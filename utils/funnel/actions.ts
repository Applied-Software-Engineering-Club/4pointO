"use server";
import { recordStep } from "./record";
import { isFunnelStep } from "./steps";

/** For the browser's counts (see countOnce). */
export async function countStep(step: string, source: string) {
  if (isFunnelStep(step)) await recordStep(step, typeof source === "string" ? source : "");
}
