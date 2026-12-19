import { runReminderJob } from "@/utils/reminders/job";

export const runtime = "nodejs";

/** The morning reminder: what's due today. Vercel calls it at 7 AM Pacific (see vercel.json). */
export function GET(request: Request) {
  return runReminderJob(request, "morning");
}
