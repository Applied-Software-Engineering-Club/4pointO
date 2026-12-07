"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { canvasFeedUrl, canvasImportRows, fetchCanvasFeed, parseCanvasFeed } from "./feed";

const FAILED = "Couldn't import from Canvas. Try again in a minute.";
const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

export type CanvasStatus = { connected: boolean; lastSyncedAt: string | null };
/** Results, not exceptions: Next hides thrown messages from the browser in production. */
export type CanvasResult = { ok: true; added: number; updated: number; lastSyncedAt: string } | { ok: false; error: string };

async function signedIn() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? null : { supabase, userId: user.id };
}

function pacificToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Fetches the feed and copies its assignments in. New ones are added; ones already here get Canvas's latest title and date. */
async function importFeed(supabase: SupabaseClient, userId: string, link: string): Promise<CanvasResult> {
  let assignments;
  try {
    assignments = parseCanvasFeed(await fetchCanvasFeed(link));
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : FAILED };
  }
  const [courses, existing] = await Promise.all([
    supabase.from("user-courses").select("id, course_number").eq("user_id", userId),
    supabase.from("syllabus-todo-items").select("canvas_uid").eq("user_id", userId).not("canvas_uid", "is", null),
  ]);
  if (courses.error || existing.error) return { ok: false, error: FAILED };
  const rows = canvasImportRows(assignments, (courses.data ?? []).map((course) => ({ id: String(course.id), courseNumber: String(course.course_number ?? "") })), pacificToday());
  const known = new Set((existing.data ?? []).map((row) => row.canvas_uid));
  const added = rows.filter((row) => !known.has(row.canvas_uid));
  // Existing ones keep the student's own changes (checked off, moved to another course).
  const updated = rows.filter((row) => known.has(row.canvas_uid)).map(({ canvas_uid, title, due_date }) => ({ user_id: userId, canvas_uid, title, due_date }));
  if (added.length) {
    const { error } = await supabase.from("syllabus-todo-items").insert(added.map((row) => ({ ...row, user_id: userId })));
    if (error) return { ok: false, error: FAILED };
  }
  if (updated.length) {
    const { error } = await supabase.from("syllabus-todo-items").upsert(updated, { onConflict: "user_id,canvas_uid" });
    if (error) return { ok: false, error: FAILED };
  }
  const lastSyncedAt = new Date().toISOString();
  await supabase.from("canvas-feeds").update({ last_synced_at: lastSyncedAt }).eq("user_id", userId);
  return { ok: true, added: added.length, updated: updated.length, lastSyncedAt };
}

export async function getCanvasStatus(): Promise<CanvasStatus> {
  const session = await signedIn();
  if (!session) return { connected: false, lastSyncedAt: null };
  const { data } = await session.supabase.from("canvas-feeds").select("last_synced_at").eq("user_id", session.userId).maybeSingle();
  return { connected: Boolean(data), lastSyncedAt: data?.last_synced_at ?? null };
}

/** Saves the student's feed link (after checking Canvas accepts it) and imports right away. */
export async function connectCanvas(input: string): Promise<CanvasResult> {
  let link: string;
  try {
    link = canvasFeedUrl(input);
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : FAILED };
  }
  const session = await signedIn();
  if (!session) return { ok: false, error: "Sign in to connect Canvas." };
  try {
    await fetchCanvasFeed(link);
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : FAILED };
  }
  const { error } = await session.supabase.from("canvas-feeds").upsert({ user_id: session.userId, feed_url: link }, { onConflict: "user_id" });
  if (error) return { ok: false, error: FAILED };
  return importFeed(session.supabase, session.userId, link);
}

export async function syncCanvas(): Promise<CanvasResult> {
  const session = await signedIn();
  if (!session) return { ok: false, error: "Sign in to sync Canvas." };
  const { data, error } = await session.supabase.from("canvas-feeds").select("feed_url").eq("user_id", session.userId).maybeSingle();
  if (error || !data) return { ok: false, error: "Import your Canvas calendar first." };
  let link: string;
  try {
    link = canvasFeedUrl(data.feed_url);
  } catch {
    return { ok: false, error: "Import your Canvas calendar again." };
  }
  return importFeed(session.supabase, session.userId, link);
}

/** Forgets the feed link. Assignments already imported stay. */
export async function disconnectCanvas(): Promise<{ ok: boolean }> {
  const session = await signedIn();
  if (!session) return { ok: false };
  const { error } = await session.supabase.from("canvas-feeds").delete().eq("user_id", session.userId);
  return { ok: !error };
}

/** For the desktop to call quietly on load: syncs when the last sync is over six hours old. True if anything changed. */
export async function syncCanvasIfStale(): Promise<boolean> {
  try {
    const status = await getCanvasStatus();
    if (!status.connected || (status.lastSyncedAt && Date.now() - Date.parse(status.lastSyncedAt) < STALE_AFTER_MS)) return false;
    const result = await syncCanvas();
    return result.ok && result.added + result.updated > 0;
  } catch {
    return false;
  }
}
