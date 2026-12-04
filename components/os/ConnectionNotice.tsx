"use client";
import { useOffline } from "next/offline";
import { useState, useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => { window.removeEventListener("online", callback); window.removeEventListener("offline", callback); };
}

/**
 * Says so when the connection drops. Next holds page changes and saves until it's back (see
 * experimental.useOffline), so nothing is lost while the app stays open. The browser's own signal
 * answers at once; Next's also catches Wi-Fi that's connected but can't reach the internet.
 */
export function ConnectionNotice() {
  const deviceOffline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
  const offline = useOffline() || deviceOffline;
  // Nothing to say until the connection has dropped at least once.
  const [dropped, setDropped] = useState(false);
  if (offline && !dropped) setDropped(true);
  if (!dropped) return null;
  // A new key restarts the entrance, and "Back online" fades itself out in CSS.
  return <p key={String(offline)} className="connection-notice" data-online={!offline} role="status">
    {offline ? <><strong>You&apos;re offline.</strong> Changes will save when you reconnect.</> : "Back online"}
  </p>;
}
