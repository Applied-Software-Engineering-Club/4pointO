"use client";
import { usePathname } from "next/navigation";
import { useOffline } from "next/offline";
import { useEffect, useState } from "react";
import { BrandMark } from "../Brand";
import { badgeCount, countVisit, dismissInstall, dismissedAt, requestInstall, shouldOffer, useInstall } from "./install";
import { useNotices } from "./notices";

/** The iPhone Share icon, so the steps point at the button the student will actually see. */
function ShareGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Share">
    <path d="M12 3v12M8 7l4-4 4 4" /><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
  </svg>;
}

/**
 * Everything that makes 4pointO behave as an installed app: the service worker that lets it open
 * offline, a one-time offer to install it, and the count of what's due on the app icon.
 */
export function AppInstall() {
  const pathname = usePathname();
  const offline = useOffline();
  const { way, asked, closed } = useInstall();
  const { notices } = useNotices();
  const [offered, setOffered] = useState(false);
  const count = badgeCount(notices);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // In development the worker stores nothing, so code edits still show on reload.
    const script = process.env.NODE_ENV === "development" ? "/sw.js?dev" : "/sw.js";
    navigator.serviceWorker.register(script, { scope: "/", updateViaCache: "none" }).catch(() => { /* The site still works without it. */ });
  }, []);

  // A few seconds into a later visit, once the desktop has settled, never on the first one.
  useEffect(() => {
    const visits = countVisit();
    if (!shouldOffer({ way, visits, dismissedAt: dismissedAt(), now: Date.now() })) return;
    const timer = window.setTimeout(() => setOffered(true), 4000);
    return () => window.clearTimeout(timer);
  }, [way]);

  // The desktop works out what's due, so the badge follows it there.
  useEffect(() => {
    if (way !== "installed" || pathname !== "/" || !("setAppBadge" in navigator)) return;
    (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => { /* Badges are a nicety. */ });
  }, [way, pathname, count]);

  const show = (way === "prompt" || way === "ios") && !offline && (asked || (offered && !closed && pathname === "/"));
  if (!show) return null;
  const touch = window.matchMedia("(pointer: coarse)").matches;

  return <section className="install-card" aria-label="Install 4pointO">
    <span className="install-icon"><BrandMark /></span>
    <div className="install-copy">
      {way === "ios"
        ? <><strong>Add 4pointO to your Home Screen</strong><p>Tap Share <ShareGlyph />, then Add to Home Screen.</p></>
        : <><strong>Install 4pointO</strong><p>{touch ? "Open it from your home screen." : "Open it in its own window, like any other app."}</p></>}
    </div>
    <div className="install-actions">
      {way === "prompt"
        ? <><button type="button" className="text-button" onClick={dismissInstall}>Not now</button><button type="button" className="button dark" onClick={() => void requestInstall()}>Install</button></>
        : <button type="button" className="button" onClick={dismissInstall}>Got it</button>}
    </div>
  </section>;
}
