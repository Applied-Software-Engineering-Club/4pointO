import { describe, expect, it } from "vitest";
import { badgeCount, installWay, isAppleTouch, shouldOffer } from "./install";
import type { Notice } from "../dashboard/deadlines";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ipad = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
const day = 24 * 60 * 60 * 1000;

describe("installing the app", () => {
  it("tells an iPad from a Mac by its touch screen", () => {
    expect(isAppleTouch(iphone, 5)).toBe(true);
    expect(isAppleTouch(ipad, 5)).toBe(true);
    expect(isAppleTouch(ipad, 0)).toBe(false);
    expect(isAppleTouch(chrome, 10)).toBe(false);
  });

  it("picks the way this device installs", () => {
    expect(installWay({ standalone: true, canPrompt: true, userAgent: chrome, touchPoints: 0 })).toBe("installed");
    expect(installWay({ standalone: false, canPrompt: true, userAgent: chrome, touchPoints: 0 })).toBe("prompt");
    expect(installWay({ standalone: false, canPrompt: false, userAgent: iphone, touchPoints: 5 })).toBe("ios");
    expect(installWay({ standalone: false, canPrompt: false, userAgent: chrome, touchPoints: 0 })).toBe("none");
  });

  it("offers it from the second visit, and not again for a month after Not now", () => {
    const now = 100 * day;
    expect(shouldOffer({ way: "prompt", visits: 1, dismissedAt: null, now })).toBe(false);
    expect(shouldOffer({ way: "prompt", visits: 2, dismissedAt: null, now })).toBe(true);
    expect(shouldOffer({ way: "ios", visits: 5, dismissedAt: now - 3 * day, now })).toBe(false);
    expect(shouldOffer({ way: "ios", visits: 5, dismissedAt: now - 31 * day, now })).toBe(true);
    expect(shouldOffer({ way: "installed", visits: 5, dismissedAt: null, now })).toBe(false);
    expect(shouldOffer({ way: "none", visits: 5, dismissedAt: null, now })).toBe(false);
  });

  it("badges the icon with what's late or due today", () => {
    const notice = (tone: Notice["tone"]): Notice => ({ id: tone, title: "", course: "", dueDate: "2026-10-19", tone, when: "" });
    expect(badgeCount([notice("late"), notice("today"), notice("soon"), notice("exam")])).toBe(2);
    expect(badgeCount([])).toBe(0);
  });
});
