import { describe, expect, it } from "vitest";
import { isWallpaperChoice, statusBarStyleAt, themeFor } from "./daypart";

describe("the installed iPhone app's status bar", () => {
  it("lets the night sky show through behind it after dark in San José", () => {
    expect(statusBarStyleAt(new Date("2026-12-04T19:35:00-08:00"))).toBe("black-translucent");
    expect(statusBarStyleAt(new Date("2026-12-05T04:00:00-08:00"))).toBe("black-translucent");
  });

  it("stays the light bar at sunrise, during the day and at sunset", () => {
    expect(statusBarStyleAt(new Date("2026-12-04T06:00:00-08:00"))).toBe("default");
    expect(statusBarStyleAt(new Date("2026-12-04T12:00:00-08:00"))).toBe("default");
    expect(statusBarStyleAt(new Date("2026-12-04T18:00:00-08:00"))).toBe("default");
  });
});

describe("wallpaper choices", () => {
  it("keeps every saved choice valid and adds three scenes", () => {
    for (const saved of ["auto", "dawn", "day", "dusk", "night", "ember", "coast", "paper"]) expect(isWallpaperChoice(saved)).toBe(true);
    expect(isWallpaperChoice("beach")).toBe(false);
  });

  it("gives each scene one theme, and the time of day picks the rest", () => {
    expect(themeFor("coast")).toBe("night");
    expect(themeFor("ember")).toBe("dusk");
    expect(themeFor("paper")).toBe("day");
    expect(themeFor("dawn")).toBe("dawn");
    expect(themeFor("auto", new Date("2026-12-04T21:00:00-08:00"))).toBe("night");
  });
});
