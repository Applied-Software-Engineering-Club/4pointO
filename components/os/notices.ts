"use client";
import { useMemo, useSyncExternalStore } from "react";
import type { Notice } from "../dashboard/deadlines";

/**
 * The desktop publishes what's due; the header's bell reads it. Kept for the tab session so an app
 * opened as a full page still shows what the desktop last saw.
 */
const storeKey = "4pointo.notices";
const seenKey = "4pointo.notices.seen";
const changed = "4pointo:notices";
let cache: string | null = null;

function read() {
  if (cache === null) {
    try { cache = sessionStorage.getItem(storeKey) ?? "[]"; } catch { cache = "[]"; }
  }
  return cache;
}
function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  return () => window.removeEventListener(changed, callback);
}
function parse(value: string): string[] | Notice[] {
  try { const list: unknown = JSON.parse(value); return Array.isArray(list) ? list : []; } catch { return []; }
}

export function publishNotices(notices: Notice[]) {
  const next = JSON.stringify(notices);
  if (next === read()) return;
  cache = next;
  try { sessionStorage.setItem(storeKey, next); } catch { /* Kept in memory for this page. */ }
  window.dispatchEvent(new Event(changed));
}

let seenCache: string | null = null;
function readSeen() {
  if (seenCache === null) {
    try { seenCache = localStorage.getItem(seenKey) ?? "[]"; } catch { seenCache = "[]"; }
  }
  return seenCache;
}
/** Remembers what was on the list when it was opened, so the badge only counts what's new. */
export function markNoticesSeen(notices: Notice[]) {
  seenCache = JSON.stringify(notices.map((notice) => notice.id));
  try { localStorage.setItem(seenKey, seenCache); } catch { /* Badge comes back next visit. */ }
  window.dispatchEvent(new Event(changed));
}

export function useNotices() {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  const seenRaw = useSyncExternalStore(subscribe, readSeen, () => "[]");
  return useMemo(() => {
    const notices = parse(raw) as Notice[];
    const seen = new Set(parse(seenRaw) as string[]);
    return { notices, unseen: notices.filter((notice) => !seen.has(notice.id)).length };
  }, [raw, seenRaw]);
}
