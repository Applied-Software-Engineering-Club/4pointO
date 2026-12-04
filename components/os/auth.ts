"use client";

export type AuthMode = "sign-in" | "sign-up";
/** Anything on the page can open the sign-in or sign-up sheet, e.g. the sample desktop's banner. */
export const authEvent = "4pointo:auth";
export function openAuth(mode: AuthMode) {
  window.dispatchEvent(new CustomEvent<AuthMode>(authEvent, { detail: mode }));
}
