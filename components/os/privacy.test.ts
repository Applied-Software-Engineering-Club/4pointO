import { describe, expect, it } from "vitest";
import { concealValue, isWidgetIds, privacyScript } from "./privacy";

describe("private widgets", () => {
  it("accepts only known widget ids", () => {
    expect(isWidgetIds(["gpa", "notes"])).toBe(true);
    expect(isWidgetIds([])).toBe(true);
    expect(isWidgetIds(["gpa", "bank-account"])).toBe(false);
    expect(isWidgetIds("gpa")).toBe(false);
  });

  it("blurs private widgets only while hiding is on", () => {
    expect(concealValue(["gpa", "notes"], true)).toBe("gpa notes");
    expect(concealValue(["gpa"], false)).toBeNull();
    expect(concealValue([], true)).toBeNull();
    expect(concealValue(["gone", "gpa"], true)).toBe("gpa");
  });

  it("sets the same value before first paint", () => {
    const run = (stored: Record<string, string>) => {
      const dataset: Record<string, string> = {};
      const localStorage = { getItem: (key: string) => stored[key] ?? null };
      new Function("localStorage", "document", privacyScript)(localStorage, { documentElement: { dataset } });
      return dataset.conceal ?? null;
    };
    expect(run({ "4pointo.private-widgets": '["gpa","notes"]' })).toBe("gpa notes");
    expect(run({ "4pointo.private-widgets": '["gpa"]', "4pointo.hide-private": "false" })).toBeNull();
    expect(run({})).toBeNull();
    expect(run({ "4pointo.private-widgets": "not json" })).toBeNull();
  });
});
