"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/auth/actions";
import { useReminders } from "@/components/os/reminders";
import { replayTour } from "@/components/os/tour";
import { usePathname, useRouter } from "next/navigation";

/** The switch for reminders on this device, or what's needed before there can be one. */
function ReminderSwitch() {
  const { way, on, busy, error, turnOn, turnOff } = useReminders();
  if (way === "checking" || way === "unsupported") return null;
  const hint = way === "install-first" ? "Add 4pointO to your Home Screen to get these."
    : way === "blocked" ? "Notifications are off for 4pointO in your browser settings."
    : on ? "The evening before and the morning of, when something's due." : null;
  return (
    <div className="border-b border-neutral-100 pb-1">
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={on}
        disabled={busy || way !== "available"}
        onClick={() => void (on ? turnOff() : turnOn())}
        className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-neutral-900 hover:bg-neutral-100 disabled:opacity-60 disabled:hover:bg-transparent"
      >
        Reminders
        <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-neutral-900" : "bg-neutral-300"}`}>
          <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4.5" : "translate-x-0.5"}`} />
        </span>
      </button>
      {hint ? <p className="px-3 pb-1 text-xs leading-snug text-neutral-500">{hint}</p> : null}
      {error ? <p role="alert" className="px-3 pb-1 text-xs leading-snug text-red-600">{error}</p> : null}
    </div>
  );
}

export function AccountMenu({
  avatarUrl,
  email,
}: {
  avatarUrl: string | null;
  email: string | null;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Account"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="flex size-8 items-center justify-center overflow-hidden rounded-full border border-neutral-200 bg-neutral-100 text-neutral-700"
      >
        {avatarUrl ? (
          // Google profile photos come from a different host for each account.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="size-full object-cover" />
        ) : (
          <AccountIcon />
        )}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-10 z-20 w-64 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
        >
          {email ? (
            <p className="truncate px-3 py-2 text-sm text-neutral-600" title={email}>
              {email}
            </p>
          ) : null}
          <ReminderSwitch />
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); replayTour(); if (pathname !== "/") router.push("/"); }}
            className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-neutral-900 hover:bg-neutral-100"
          >
            Replay tour
          </button>
          <Link
            href="/privacy"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-neutral-900 hover:bg-neutral-100"
          >
            Privacy and your data
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              role="menuitem"
              className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function AccountIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
      <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5Z" />
    </svg>
  );
}
