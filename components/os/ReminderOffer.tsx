"use client";
import { useReminders } from "./reminders";

/** Asks once setup is done: reminders the evening before and the morning of. Says how to get there when this device can't yet. */
export function ReminderOffer({ demo }: { demo: boolean }) {
  const { way, on, busy, error, turnOn } = useReminders({ demo });
  if (way === "checking" || way === "unsupported") return null;
  return <div className="reminder-offer">
    {on
      ? <p role="status"><strong>Reminders are on.</strong> {demo ? "That's what one looks like. They come the evening before and the morning of, when something's due." : "You'll get one the evening before and the morning of, when something's due."}</p>
      : way === "install-first"
        ? <p><strong>Get a reminder before things are due</strong> Add 4pointO to your Home Screen first: tap Share, then Add to Home Screen.</p>
        : way === "blocked"
          ? <p><strong>Notifications are off for 4pointO.</strong> Turn them on in your browser&apos;s settings to get reminders.</p>
          : <><p><strong>Get a reminder before things are due</strong> The evening before and the morning of, with exams coming up. Only when something&apos;s due.</p>
            <button type="button" className="button" onClick={() => void turnOn()} disabled={busy}>{busy ? "Turning on…" : "Remind me"}</button></>}
    {error && <p className="setup-error" role="alert">{error}</p>}
  </div>;
}
