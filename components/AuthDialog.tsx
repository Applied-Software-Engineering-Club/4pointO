"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";
import { LockScreen } from "@/components/os/LockScreen";
import { createClient } from "@/utils/supabase/client";
import { authEvent, type AuthMode } from "@/components/os/auth";
import { tourKey } from "@/components/os/tour";

/**
 * A visitor's first visit opens with the desktop's welcome and tour instead (see Dashboard), which
 * ends at this sheet. After that, each new session greets them here, ready to sign in.
 */
function returningVisitor() {
  try { return window.localStorage.getItem(tourKey("visitor")) === JSON.stringify("done"); } catch { return false; }
}

const initialState: AuthState = { error: null, message: null };

export function AuthDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingOpen = useRef(false);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googlePending, setGooglePending] = useState(false);
  const callbackError = useSearchParams().get("auth_error");

  useEffect(() => {
    if (pendingOpen.current) {
      pendingOpen.current = false;
      dialogRef.current?.showModal();
    }
  }, [mode]);

  useEffect(() => {
    if (callbackError && !dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }, [callbackError]);

  function open(next: AuthMode) {
    if (mode === next) {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
      return;
    }

    pendingOpen.current = true;
    setMode(next);
  }

  // Other parts of the page (the sample desktop's banner) ask for the sheet with openAuth().
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; });
  useEffect(() => {
    const onAsk = (event: Event) => openRef.current((event as CustomEvent<AuthMode>).detail === "sign-in" ? "sign-in" : "sign-up");
    window.addEventListener(authEvent, onAsk);
    return () => window.removeEventListener(authEvent, onAsk);
  }, []);

  async function continueWithGoogle() {
    setGoogleError(null);
    setGooglePending(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          hd: "sjsu.edu",
        },
      },
    });

    if (error) {
      setGoogleError(error.message);
      setGooglePending(false);
    }
  }

  return (
    <>
      <div className="header-auth">
        <button type="button" onClick={() => open("sign-in")} className="auth-link">
          Sign in
        </button>
        <button type="button" onClick={() => open("sign-up")} className="auth-link primary">
          Sign up
        </button>
      </div>
      <LockScreen dialogRef={dialogRef} title={mode === "sign-in" ? "Sign in" : "Sign up"} dismissLabel="Continue as guest" greet={returningVisitor}>
        <button type="button" onClick={continueWithGoogle} disabled={googlePending} className="lock-button">
          {googlePending ? "Redirecting…" : "Continue with Google"}
        </button>
        {googleError ? <p className="lock-error">{googleError}</p> : null}
        <p className="lock-or">or</p>
        {mode === "sign-in" ? (
          <AuthForm key="sign-in" mode="sign-in" action={signIn} callbackError={callbackError} onSwitch={() => setMode("sign-up")} />
        ) : (
          <AuthForm key="sign-up" mode="sign-up" action={signUp} callbackError={callbackError} onSwitch={() => setMode("sign-in")} />
        )}
      </LockScreen>
    </>
  );
}

function AuthForm({
  mode,
  action,
  callbackError,
  onSwitch,
}: {
  mode: AuthMode;
  action: (state: AuthState, formData: FormData) => Promise<AuthState>;
  callbackError: string | null;
  onSwitch: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const error = state.error ?? callbackError;
  const submitLabel = mode === "sign-in" ? "Sign in" : "Sign up";

  return (
    <form action={formAction} className="lock-form">
      {mode === "sign-up" ? (
        <>
          <label htmlFor="sign-up-first-name" className="lock-label">
            First name
          </label>
          <input
            id="sign-up-first-name"
            name="firstName"
            type="text"
            required
            maxLength={40}
            autoComplete="given-name"
            className="lock-field"
          />
        </>
      ) : null}
      <label htmlFor={`${mode}-email`} className="lock-label">
        {mode === "sign-up" ? "SJSU email" : "Email"}
      </label>
      <input
        id={`${mode}-email`}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder={mode === "sign-up" ? "name@sjsu.edu" : undefined}
        className="lock-field"
      />
      {mode === "sign-up" ? <p className="lock-hint">Use your @sjsu.edu address.</p> : null}
      <label htmlFor={`${mode}-password`} className="lock-label">
        Password
      </label>
      <input
        id={`${mode}-password`}
        name="password"
        type="password"
        required
        minLength={mode === "sign-up" ? 6 : undefined}
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        className="lock-field"
      />
      {error ? <p className="lock-error">{error}</p> : null}
      {state.message ? <p className="lock-hint">{state.message}</p> : null}
      <button type="submit" disabled={pending} className="lock-button primary">
        {pending ? "Please wait…" : submitLabel}
      </button>
      <button type="button" onClick={onSwitch} className="lock-switch">
        {mode === "sign-in" ? "Need an account? Sign up" : "Already have an account? Sign in"}
      </button>
    </form>
  );
}
