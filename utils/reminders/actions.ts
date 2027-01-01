"use server";

import { createClient } from "@/utils/supabase/server";
import { isPushEndpoint } from "./endpoint";

export type ReminderResult = { ok: true } | { ok: false; error: string };
type Subscription = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

const base64url = /^[A-Za-z0-9_-]+={0,2}$/;

/** Saves this browser's push address for the student's morning reminders. */
export async function saveReminder(subscription: Subscription): Promise<ReminderResult> {
  const { endpoint, keys } = subscription ?? {};
  const p256dh = keys?.p256dh, auth = keys?.auth;
  if (typeof endpoint !== "string" || !isPushEndpoint(endpoint)
    || typeof p256dh !== "string" || !base64url.test(p256dh) || p256dh.length > 200
    || typeof auth !== "string" || !base64url.test(auth) || auth.length > 100) {
    return { ok: false, error: "This browser can't get reminders." };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to get reminders." };
  const { error } = await supabase.from("push-subscriptions").upsert({ user_id: user.id, endpoint, p256dh, auth }, { onConflict: "user_id,endpoint" });
  return error ? { ok: false, error: "Couldn't turn on reminders. Try again in a minute." } : { ok: true };
}

/** Stops reminders to this browser. */
export async function removeReminder(endpoint: string): Promise<ReminderResult> {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { ok: false, error: "Couldn't turn off reminders." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to change reminders." };
  const { error } = await supabase.from("push-subscriptions").delete().eq("user_id", user.id).eq("endpoint", endpoint);
  return error ? { ok: false, error: "Couldn't turn off reminders. Try again in a minute." } : { ok: true };
}
