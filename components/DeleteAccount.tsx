"use client";

import { useState } from "react";
import { deleteAccount } from "@/app/auth/actions";
import { tourKey } from "@/components/os/tour";

/** What this browser keeps for a signed-in student: notes, layout, checked-off items, what-if grades, tour progress. */
function clearThisDevice(userId: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("4pointo.personal.") || key === tourKey(userId)) localStorage.removeItem(key);
    }
  } catch { /* Storage is off; there's nothing kept here. */ }
}

async function stopReminders() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe();
  } catch { /* No reminders on this device. */ }
}

/** Deletes the account after one confirmation, then clears this browser and goes home. */
export function DeleteAccount({ userId, email }: { userId: string; email: string | null }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    const result = await deleteAccount();
    if (result.error) {
      setError(result.error);
      setBusy(false);
      return;
    }
    clearThisDevice(userId);
    await stopReminders();
    // A full load on purpose: nothing of the deleted account (its session, or anything a component
    // still holds in memory) may survive, which a client-side navigation can't promise.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  if (!confirming) {
    return <button type="button" className="button privacy-danger" onClick={() => setConfirming(true)}>Delete my account</button>;
  }
  return (
    <div className="privacy-confirm" role="group" aria-labelledby="delete-confirm-title">
      <p id="delete-confirm-title"><strong>Delete {email ?? "your account"} and everything saved with it?</strong></p>
      <p>Your classes, assignments, calendar events, grades, Canvas link, reminders and reviews are removed right away. This can’t be undone.</p>
      {error ? <p role="alert" className="privacy-error">{error}</p> : null}
      <div className="privacy-confirm-actions">
        <button type="button" className="button" onClick={() => { setConfirming(false); setError(null); }} disabled={busy}>Keep my account</button>
        <button type="button" className="button privacy-danger is-solid" onClick={() => void confirm()} disabled={busy}>{busy ? "Deleting…" : "Delete everything"}</button>
      </div>
    </div>
  );
}
