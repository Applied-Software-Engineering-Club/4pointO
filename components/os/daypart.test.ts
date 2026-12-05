import { describe, expect, it } from "vitest";
import { statusBarStyleAt } from "./daypart";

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
