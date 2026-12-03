"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { OsAction } from "./apps";

const eventName = "4pointo:action";

/** Dock and palette actions. On the desktop they run in place; elsewhere they open the desktop first. */
export function useRunOsAction() {
  const router = useRouter();
  const pathname = usePathname();
  return (action: OsAction) => {
    if (pathname === "/") window.dispatchEvent(new CustomEvent<OsAction>(eventName, { detail: action }));
    else router.push(`/?mode=${action}`, { transitionTypes: ["app-close"] });
  };
}

export function useOsActionListener(handler: (action: OsAction) => void) {
  useEffect(() => {
    const listener = (event: Event) => handler((event as CustomEvent<OsAction>).detail);
    window.addEventListener(eventName, listener);
    return () => window.removeEventListener(eventName, listener);
  }, [handler]);
}
