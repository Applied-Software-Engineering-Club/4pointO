"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  connectCanvas,
  disconnectCanvas,
  syncCanvas,
  type CanvasResult,
  type CanvasStatus,
} from "@/apps/syllabus-tracker/backend/canvas/actions";
import { loadList } from "./source";

function syncedAgo(value: string | null) {
  if (!value) return "Not synced yet";
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60000);
  if (minutes < 1) return "Synced just now";
  if (minutes < 60) return `Synced ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `Synced ${hours} hr ago` : `Synced ${new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

function summary(result: Extract<CanvasResult, { ok: true }>) {
  if (!result.added && !result.updated) return "No assignments due in Canvas right now.";
  const plural = (count: number) => `${count} assignment${count === 1 ? "" : "s"}`;
  return result.added ? `Added ${plural(result.added)}.` : `Up to date: ${plural(result.updated)} from Canvas.`;
}

/** Connects the student's Canvas calendar feed, so assignments arrive on their own. */
export function CanvasConnect({ onImported }: { onImported: () => void }) {
  const [status, setStatus] = useState<CanvasStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    loadList("canvas").then((loaded) => { if (active) setStatus(loaded); }).catch(() => { if (active) setStatus({ connected: false, lastSyncedAt: null }); });
    return () => { active = false; };
  }, []);

  function finish(result: CanvasResult) {
    if (!result.ok) { setMessage({ text: result.error, error: true }); return; }
    setStatus({ connected: true, lastSyncedAt: result.lastSyncedAt });
    setMessage({ text: summary(result), error: false });
    setOpen(false);
    setLink("");
    onImported();
  }

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try { finish(await connectCanvas(link)); }
    catch { setMessage({ text: "Couldn't import from Canvas. Try again in a minute.", error: true }); }
    finally { setBusy(false); }
  }

  async function sync() {
    setBusy(true);
    setMessage(null);
    try { finish(await syncCanvas()); }
    catch { setMessage({ text: "Couldn't import from Canvas. Try again in a minute.", error: true }); }
    finally { setBusy(false); }
  }

  async function disconnect() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await disconnectCanvas();
      if (result.ok) { setStatus({ connected: false, lastSyncedAt: null }); setMessage({ text: "Canvas disconnected. Imported assignments stay.", error: false }); }
      else setMessage({ text: "Couldn't disconnect Canvas.", error: true });
    } finally { setBusy(false); }
  }

  if (!status) return null;

  return (
    <div className="mt-4 rounded-xl border border-neutral-200 px-4 py-3">
      {status.connected ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex-1 text-sm text-neutral-900">
            Canvas calendar imported
            <span className="ml-2 text-xs text-neutral-500">{syncedAgo(status.lastSyncedAt)}</span>
          </p>
          <button type="button" onClick={() => void sync()} disabled={busy} className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60">
            {busy ? "Syncing" : "Sync now"}
          </button>
          <button type="button" onClick={() => void disconnect()} disabled={busy} className="text-sm text-neutral-500 hover:text-neutral-900 disabled:opacity-60">
            Disconnect
          </button>
        </div>
      ) : open ? (
        <form onSubmit={connect} noValidate>
          <label className="text-sm font-medium text-neutral-900" htmlFor="canvas-feed">Canvas calendar link</label>
          <p className="mt-1 text-xs leading-relaxed text-neutral-600">
            You don&apos;t sign in to Canvas. In Canvas, open Calendar and click Calendar Feed at the bottom right, then copy the link and paste it here. Only due dates and class names come over, not grades or messages. New assignments come in when you open your desktop, every few hours at most.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              id="canvas-feed"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://sjsu.instructure.com/feeds/calendars/user_…"
              className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-400"
            />
            <button type="submit" disabled={busy || !link.trim()} className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60">
              {busy ? "Importing" : "Import"}
            </button>
            <button type="button" onClick={() => { setOpen(false); setMessage(null); }} className="px-2 text-sm text-neutral-500 hover:text-neutral-900">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex-1 text-sm text-neutral-900">
            Import assignments from Canvas
            <span className="ml-2 text-xs text-neutral-500">Due dates stay up to date</span>
          </p>
          <button type="button" onClick={() => setOpen(true)} className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800">
            Import Canvas calendar
          </button>
        </div>
      )}
      {message ? <p role="status" className={`mt-2 text-sm ${message.error ? "text-red-700" : "text-green-700"}`}>{message.text}</p> : null}
    </div>
  );
}
