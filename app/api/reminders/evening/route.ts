import { runReminderJob } from "@/utils/reminders/job";

export const runtime = "nodejs";

/** The evening reminder: what's due tomorrow. Vercel calls it at 7 PM Pacific (see vercel.json). */
export function GET(request: Request) {
  return runReminderJob(request, "evening");
}
