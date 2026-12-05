"use client";
import { useReminders } from "./reminders";

/** Asks once setup is done: a morning reminder of what's due. Says how to get there when this device can't yet. */
export function ReminderOffer({ demo }: { demo: boolean }) {
  const { way, on, busy, error, turnOn } = useReminders({ demo });
  if (way === "checking" || way === "unsupported") return null;
  return <div className="reminder-offer">
    {on
      ? <p role="status"><strong>Reminders are on.</strong> {demo ? "That's what one looks like. They come each morning when something's due." : "You'll get one each morning when something's due."}</p>
      : way === "install-first"
        ? <p><strong>Get a reminder each morning</strong> Add 4pointO to your Home Screen first: tap Share, then Add to Home Screen.</p>
        : way === "blocked"
          ? <p><strong>Notifications are off for 4pointO.</strong> Turn them on in your browser&apos;s settings to get morning reminders.</p>
          : <><p><strong>Get a reminder each morning</strong> What&apos;s due that day and exams coming up. Only on days something&apos;s due.</p>
            <button type="button" className="button" onClick={() => void turnOn()} disabled={busy}>{busy ? "Turning on…" : "Remind me"}</button></>}
    {error && <p className="setup-error" role="alert">{error}</p>}
  </div>;
}
