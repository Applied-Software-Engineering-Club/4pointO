import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import { getSupabaseEnv } from "@/utils/supabase/env";
import { vapidPublicKey, vapidSubject } from "@/utils/reminders/keys";
import { morningReminder, type ReminderTask } from "@/utils/reminders/message";

export const runtime = "nodejs";

type Due = { id: string; endpoint: string; p256dh: string; auth: string; tasks: ReminderTask[] };

function pacificToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function sameSecret(given: string | null, secret: string) {
  const a = Buffer.from(given ?? ""), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The morning reminder job. Vercel calls it once a day (see vercel.json) with CRON_SECRET. It
 * sends each student who turned reminders on what's due, at most once a day, and forgets
 * browsers that have since turned notifications off.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const env = getSupabaseEnv();
  if (!secret || !privateKey || !env) return Response.json({ error: "Reminders aren't set up on this server." }, { status: 503 });
  if (!sameSecret(request.headers.get("authorization"), secret)) return Response.json({ error: "Not allowed." }, { status: 401 });

  const today = pacificToday();
  // No session and no admin key: the database lets this key read only what reminders need.
  const supabase = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("reminders_due", { job_key: secret, today });
  if (error) return Response.json({ error: "Couldn't load reminders." }, { status: 500 });

  setVapidDetails(vapidSubject, vapidPublicKey, privateKey);
  const rows = (data ?? []) as Due[];
  const sent: string[] = [], gone: string[] = [];
  let quiet = 0, failed = 0;
  // A few at a time, so one slow push service doesn't hold up the rest.
  for (let start = 0; start < rows.length; start += 10) {
    await Promise.all(rows.slice(start, start + 10).map(async (row) => {
      const reminder = morningReminder(row.tasks, today);
      if (!reminder) { quiet += 1; sent.push(row.id); return; }
      try {
        await sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify({ ...reminder, url: "/" }),
          { TTL: 6 * 60 * 60, urgency: "normal", topic: "morning", timeout: 10_000 },
        );
        sent.push(row.id);
      } catch (caught) {
        if (caught instanceof WebPushError && (caught.statusCode === 404 || caught.statusCode === 410)) gone.push(row.id);
        else failed += 1;
      }
    }));
  }
  if (sent.length || gone.length) {
    const { error: markError } = await supabase.rpc("reminders_sent", { job_key: secret, today, sent, gone });
    if (markError) return Response.json({ error: "Sent, but couldn't mark reminders sent." }, { status: 500 });
  }
  return Response.json({ today, sent: sent.length - quiet, quiet, gone: gone.length, failed });
}
