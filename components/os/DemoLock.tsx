"use client";
import { useRef } from "react";
import { LockScreen, unlock } from "./LockScreen";

/** The demo has no accounts: the sample profile locks the screen, and Unlock opens it again. */
export function DemoLock() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="profile-circle" aria-label="Lock screen" title="Lock screen" onClick={() => dialogRef.current?.showModal()}>MC</button>
    <LockScreen dialogRef={dialogRef} title="Maya" greet>
      <button type="button" className="lock-button primary" autoFocus onClick={() => unlock(dialogRef.current)}>Unlock</button>
      <p className="lock-hint">Sign-in is off in the demo</p>
    </LockScreen>
  </>;
}
