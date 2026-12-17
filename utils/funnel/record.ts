import "server-only";
import { createClient } from "@/utils/supabase/server";
import { isFunnelStep, type FunnelStep } from "./steps";

/** Only the live site counts, so development, previews and tests never touch the numbers. */
const countingOn = () => process.env.VERCEL_ENV === "production" || process.env.FUNNEL_COUNTING === "on";

/** Adds one to a step for today. Never throws: a count that doesn't make it is not worth an error. */
export async function recordStep(step: FunnelStep, source = "") {
  if (!countingOn() || !isFunnelStep(step)) return;
  try {
    const supabase = await createClient();
    await supabase.rpc("count_funnel_step", { p_step: step, p_source: source.slice(0, 24) });
  } catch { /* The numbers are a little low; nothing else changes. */ }
}
