import "server-only";
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import { getSupabaseEnv } from "../supabase/env";
import { isPushEndpoint } from "./endpoint";
import { vapidPublicKey, vapidSubject } from "./keys";
import { eveningReminder, morningReminder, type Reminder, type ReminderTask } from "./message";

export type ReminderKind = "morning" | "evening";

type Due = { id: string; endpoint: string; p256dh: string; auth: string; tasks: ReminderTask[] };

/**
 * The two daily runs. Each has its own pair of database functions, so each remembers on its own
 * whether it already reached a phone today. A reminder that can't be delivered in time expires:
 * the morning's by early afternoon, the evening's before midnight.
 */
const kinds: Record<ReminderKind, { due: string; sent: string; compose: (tasks: ReminderTask[], today: string) => Reminder | null; ttl: number }> = {
  morning: { due: "reminders_due", sent: "reminders_sent", compose: morningReminder, ttl: 6 * 60 * 60 },
  evening: { due: "evening_reminders_due", sent: "evening_reminders_sent", compose: eveningReminder, ttl: 4 * 60 * 60 },
};

function pacificToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function sameSecret(given: string | null, secret: string) {
  const a = Buffer.from(given ?? ""), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * A reminder run. Vercel calls it on schedule (see vercel.json) with CRON_SECRET. It sends each
 * student who turned reminders on what's worth knowing, at most once a day per run, and forgets
 * browsers that have since turned notifications off.
 */
export async function runReminderJob(request: Request, kind: ReminderKind) {
  const secret = process.env.CRON_SECRET;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const env = getSupabaseEnv();
  if (!secret || !privateKey || !serviceRole || !env) return Response.json({ error: "Reminders aren't set up on this server." }, { status: 503 });
  if (!sameSecret(request.headers.get("authorization"), secret)) return Response.json({ error: "Not allowed." }, { status: 401 });

  const run = kinds[kind];
  const today = pacificToday();
  // Service role only: the reminder functions are closed to the anon key (see the reminder job migration).
  const supabase = createClient(env.url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc(run.due, { job_key: secret, today });
  if (error) return Response.json({ error: "Couldn't load reminders." }, { status: 500 });

  setVapidDetails(vapidSubject, vapidPublicKey, privateKey);
  const rows = (data ?? []) as Due[];
  const sent: string[] = [], gone: string[] = [];
  let quiet = 0, failed = 0;
  // A few at a time, so one slow push service doesn't hold up the rest.
  for (let start = 0; start < rows.length; start += 10) {
    await Promise.all(rows.slice(start, start + 10).map(async (row) => {
      // Old rows, or a direct table insert, can still hold a non-push URL. Never POST to those.
      if (!isPushEndpoint(row.endpoint)) { gone.push(row.id); return; }
      const reminder = run.compose(row.tasks, today);
      if (!reminder) { quiet += 1; sent.push(row.id); return; }
      try {
        await sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify({ ...reminder, url: "/", tag: kind }),
          { TTL: run.ttl, urgency: "normal", topic: kind, timeout: 10_000 },
        );
        sent.push(row.id);
      } catch (caught) {
        if (caught instanceof WebPushError && (caught.statusCode === 404 || caught.statusCode === 410)) gone.push(row.id);
        else failed += 1;
      }
    }));
  }
  if (sent.length || gone.length) {
    const { error: markError } = await supabase.rpc(run.sent, { job_key: secret, today, sent, gone });
    if (markError) return Response.json({ error: "Sent, but couldn't mark reminders sent." }, { status: 500 });
  }
  return Response.json({ today, sent: sent.length - quiet, quiet, gone: gone.length, failed });
}
