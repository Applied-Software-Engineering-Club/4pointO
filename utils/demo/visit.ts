import "server-only";
import { getAuthUser } from "@/utils/supabase/server";
import { isLocalPreview } from "@/utils/preview";
import { demoDashboard } from "./fixtures";

export type SampleVisit = { namespace: string; today: string; preview: boolean };

/** Today's date on campus, as the desktop counts it. */
export function campusDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/**
 * Whether a tool shows the sample student, and in which space: the local demo (frozen on the
 * sample's own day) or a visitor who hasn't signed in (moved to today). Null for a student.
 */
export async function sampleVisit(): Promise<SampleVisit | null> {
  if (isLocalPreview()) return { namespace: "4pointo.demo.v1", today: demoDashboard.date, preview: true };
  if (await getAuthUser()) return null;
  return { namespace: "4pointo.sample.v1", today: campusDate(), preview: false };
}
