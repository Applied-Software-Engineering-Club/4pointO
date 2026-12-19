import { describe, expect, it } from "vitest";
import { bootKey, replaySplashScript, splashShownScript } from "./boot";

type Visit = { referrer?: string; type?: string; seen?: boolean };

/** Runs the pre-paint check and says whether the splash will play. */
function splashPlays({ referrer = "", type = "navigate", seen = true }: Visit) {
  const stored = new Map<string, string>(seen ? [[bootKey, "1"]] : []);
  const sessionStorage = { getItem: (k: string) => stored.get(k) ?? null, removeItem: (k: string) => void stored.delete(k) };
  const performance = { getEntriesByType: () => [{ type }] };
  new Function("performance", "document", "location", "sessionStorage", replaySplashScript)(
    performance, { referrer }, { origin: "https://4point-o.vercel.app" }, sessionStorage,
  );
  return !stored.has(bootKey);
}

describe("the boot splash", () => {
  it("plays again for someone who follows a link from another site", () => {
    expect(splashPlays({ referrer: "https://github.com/" })).toBe(true);
    expect(splashPlays({ referrer: "https://www.google.com/" })).toBe(true);
  });

  it("stays away when the tab has seen it and the visit starts here", () => {
    expect(splashPlays({ referrer: "" })).toBe(false);
    expect(splashPlays({ referrer: "https://4point-o.vercel.app/gpa-calc" })).toBe(false);
  });

  it("doesn't replay on a reload or Back/Forward, even after arriving from a link", () => {
    expect(splashPlays({ referrer: "https://github.com/", type: "reload" })).toBe(false);
    expect(splashPlays({ referrer: "https://github.com/", type: "back_forward" })).toBe(false);
  });

  it("doesn't replay on the way back from signing in", () => {
    expect(splashPlays({ referrer: "https://accounts.google.com/" })).toBe(false);
    expect(splashPlays({ referrer: "https://abcd1234.supabase.co/" })).toBe(false);
  });

  it("only treats the real sign-in hosts as sign-in", () => {
    expect(splashPlays({ referrer: "https://accountsxgoogle.com/" })).toBe(true);
    expect(splashPlays({ referrer: "https://notsupabase.co/" })).toBe(true);
  });

  it("still plays on a first visit, and never breaks on an odd referrer", () => {
    expect(splashPlays({ seen: false })).toBe(true);
    expect(splashPlays({ referrer: "not a url" })).toBe(false);
  });
});

/** Runs the pre-paint check on a first visit to a page and says whether the splash shows there. */
function splashShows(pathname: string, seen = false) {
  const root = { dataset: {} as Record<string, string> };
  const sessionStorage = { getItem: (k: string) => (seen && k === bootKey ? "1" : null) };
  new Function("document", "location", "sessionStorage", splashShownScript)({ documentElement: root }, { pathname }, sessionStorage);
  return root.dataset.booted !== "1";
}

describe("where the boot splash shows", () => {
  it("plays when someone opens the desktop", () => {
    expect(splashShows("/")).toBe(true);
  });

  it("stays out of the way when a link opens a tool or an invite straight away", () => {
    for (const path of ["/gpa-calc", "/syllabus-tracker", "/course-planner", "/join/abc123", "/privacy"]) expect(splashShows(path)).toBe(false);
  });

  it("never plays twice in a tab", () => {
    expect(splashShows("/", true)).toBe(false);
  });
});
