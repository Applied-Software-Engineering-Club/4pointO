"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { removeReminder, saveReminder } from "@/utils/reminders/actions";
import { vapidPublicKey } from "@/utils/reminders/keys";
import { isAppleTouch } from "./install";

/**
 * Reminders (the evening before and the morning of) on this device. `way` says whether they can be turned on here:
 * `install-first` is an iPhone or iPad, which only lets Home Screen apps send notifications;
 * `blocked` means notifications were turned off for 4pointO in the browser's settings.
 */
export type ReminderWay = "checking" | "available" | "install-first" | "blocked" | "unsupported";

function currentWay(): ReminderWay {
  if (!("serviceWorker" in navigator) || !("Notification" in window) || !("PushManager" in window)) {
    // iPhones in Safari have no push until 4pointO is on the Home Screen.
    return isAppleTouch(navigator.userAgent, navigator.maxTouchPoints) && !window.matchMedia("(display-mode: standalone)").matches ? "install-first" : "unsupported";
  }
  return Notification.permission === "denied" ? "blocked" : "available";
}

function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

const sample = { title: "3 due today", body: "Graph problem set (CS 146), Probability practice (STAT 95) and 1 more. Midterm 2 is on Friday." };

/** `demo`: the local demo has no account, so turning reminders on shows what one looks like instead. */
const noSubscribe = () => () => {};

export function useReminders({ demo = false }: { demo?: boolean } = {}) {
  const device = useSyncExternalStore(noSubscribe, currentWay, (): ReminderWay => "checking");
  // Whether this browser already gets reminders is only known once its service worker answers.
  const [checked, setChecked] = useState<"yes" | "failed" | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = device === "available" && !demo;
  const way: ReminderWay = blocked ? "blocked" : !live ? device : checked === "failed" ? "unsupported" : checked ? "available" : "checking";

  useEffect(() => {
    if (!live) return;
    let active = true;
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => { if (active) { setOn(Boolean(subscription)); setChecked("yes"); } })
      .catch(() => { if (active) setChecked("failed"); });
    return () => { active = false; };
  }, [live]);

  const turnOn = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { if (permission === "denied") setBlocked(true); return; }
      const registration = await navigator.serviceWorker.ready;
      if (demo) {
        await registration.showNotification(sample.title, { body: sample.body, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: "morning" });
        setOn(true);
        return;
      }
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidPublicKey) });
      const result = await saveReminder(subscription.toJSON());
      if (!result.ok) { await subscription.unsubscribe().catch(() => {}); setError(result.error); return; }
      setOn(true);
    } catch {
      setError("Couldn't turn on reminders here. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  }, [demo]);

  const turnOff = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      if (!demo) {
        const subscription = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
        if (subscription) {
          const result = await removeReminder(subscription.endpoint);
          if (!result.ok) { setError(result.error); return; }
          await subscription.unsubscribe();
        }
      }
      setOn(false);
    } catch {
      setError("Couldn't turn off reminders. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  }, [demo]);

  return { way, on, busy, error, turnOn, turnOff };
}
