"use client";
import { useSyncExternalStore } from "react";
import type { Notice } from "../dashboard/deadlines";

/**
 * Installing 4pointO as an app. Browsers that can install it (Chrome, Edge, Samsung Internet) hand
 * over a prompt we can show from our own button; iPhones and iPads install from the Share menu,
 * so they get the steps instead. Nothing here is sent anywhere.
 */
export type InstallWay = "installed" | "prompt" | "ios" | "none";

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window { __installPrompt?: InstallPrompt }
}

export const visitsKey = "4pointo.visits";
export const dismissedKey = "4pointo.install-dismissed";
const visitCountedKey = "4pointo.visit-counted";
const dayMs = 24 * 60 * 60 * 1000;

export function isAppleTouch(userAgent: string, touchPoints: number) {
  // iPadOS asks for desktop sites and calls itself a Mac; only the touch screen gives it away.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
}

export function installWay({ standalone, canPrompt, userAgent, touchPoints }: { standalone: boolean; canPrompt: boolean; userAgent: string; touchPoints: number }): InstallWay {
  if (standalone) return "installed";
  if (canPrompt) return "prompt";
  return isAppleTouch(userAgent, touchPoints) ? "ios" : "none";
}

/** Not on a first visit, and not again for a month after "Not now". */
export function shouldOffer({ way, visits, dismissedAt, now }: { way: InstallWay; visits: number; dismissedAt: number | null; now: number }) {
  if (way !== "prompt" && way !== "ios") return false;
  if (visits < 2) return false;
  return dismissedAt === null || now - dismissedAt > 30 * dayMs;
}

/** The number on the app icon: what's late or due today. */
export function badgeCount(notices: Notice[]) {
  return notices.filter((notice) => notice.tone === "late" || notice.tone === "today").length;
}

/** Counts this as a visit once per browser session. Returns the total so far. */
export function countVisit() {
  try {
    let visits = Number(localStorage.getItem(visitsKey)) || 0;
    if (!sessionStorage.getItem(visitCountedKey)) {
      visits += 1;
      localStorage.setItem(visitsKey, String(visits));
      sessionStorage.setItem(visitCountedKey, "1");
    }
    return visits;
  } catch { return 0; }
}

export function dismissedAt() {
  try { const value = Number(localStorage.getItem(dismissedKey)); return value > 0 ? value : null; } catch { return null; }
}

// ── The live state, shared by the install card and the command palette ──
/** `asked`: someone asked for the steps from the palette. `closed`: put away for this visit. */
type State = { way: InstallWay; asked: boolean; closed: boolean };
const serverState: State = { way: "none", asked: false, closed: false };
let state: State | null = null;
let prompt: InstallPrompt | null = null;
let started = false;
const listeners = new Set<() => void>();

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function compute(): State {
  const way = installWay({ standalone: standalone(), canPrompt: prompt !== null, userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints });
  return { way, asked: state?.asked ?? false, closed: state?.closed ?? false };
}
function update(next: Partial<State> = {}) {
  state = { ...compute(), ...next };
  listeners.forEach((listener) => listener());
}
function start() {
  if (started) return;
  started = true;
  // The browser may offer the prompt before React is running; the boot script keeps it for us.
  prompt = window.__installPrompt ?? null;
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); prompt = event as InstallPrompt; update(); });
  window.addEventListener("appinstalled", () => { prompt = null; update({ way: "installed", asked: false }); });
  window.matchMedia("(display-mode: standalone)").addEventListener("change", () => update());
}
function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function snapshot() {
  start();
  if (!state) state = compute();
  return state;
}

export function useInstall() {
  return useSyncExternalStore(subscribe, snapshot, () => serverState);
}

/** The Install button and the palette: the browser's own prompt, or the steps on an iPhone. */
export async function requestInstall() {
  if (prompt) {
    const pending = prompt;
    prompt = null; // A prompt can only be shown once.
    window.__installPrompt = undefined;
    update({ asked: false, closed: true });
    await pending.prompt();
    const { outcome } = await pending.userChoice;
    if (outcome === "dismissed") dismissInstall();
    return;
  }
  if (snapshot().way === "ios") update({ asked: true, closed: false });
}

export function dismissInstall() {
  try { localStorage.setItem(dismissedKey, String(Date.now())); } catch { /* Offered again next visit. */ }
  update({ asked: false, closed: true });
}
