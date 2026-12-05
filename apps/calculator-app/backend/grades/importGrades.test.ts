import { describe, expect, it } from "vitest";
import type { ImportRow } from "./matchGrades";
import { checkSaveRows, toSaveRows, type SaveRow } from "./saveRows";

const row = (more: Partial<SaveRow> = {}): SaveRow => ({ existingId: null, code: "CS 146", season: "Fall", year: "2026", letter: "A", percent: "96.5", units: 3, catalogId: null, ...more });
const failed = "Couldn't save these grades.";

describe("checkSaveRows", () => {
  it("accepts rows the Grades table can hold", () => {
    expect(checkSaveRows([row(), row({ existingId: "row-1", code: "CS 147", letter: "W", percent: null, units: 0.5 })])).toBeNull();
  });

  it.each([
    ["more than 60 rows", Array.from({ length: 61 }, (_, index) => row({ code: `CS ${index}` }))],
    ["a letter the table doesn't hold", [row({ letter: "P" })]],
    ["a percent over 100", [row({ percent: "100.5" })]],
    ["a percent with three decimals", [row({ percent: "88.456" })]],
    ["too many units", [row({ units: 7 })]],
    ["an unknown season", [row({ season: "Autumn" })]],
    ["a short year", [row({ year: "26" })]],
    ["a code over 120 characters", [row({ code: "X".repeat(121) })]],
    ["the same class twice", [row({ existingId: "row-1" }), row({ existingId: "row-1", code: "CS 147" })]],
    ["the same new class twice", [row(), row({ letter: "B" })]],
  ])("refuses %s", (_, rows) => {
    expect(checkSaveRows(rows)).toBe(failed);
  });
});

describe("toSaveRows", () => {
  it("keeps the ticked rows and writes percents with at most two decimals", () => {
    const base = { title: "", season: "Fall", year: "2026", estimated: true, note: "", key: "", previous: "", unitsGuessed: false } as const;
    const rows: ImportRow[] = [
      { ...base, code: "CS 146", percent: 88.456, letter: "B+", units: 4, existingId: "row-1", include: true, catalogId: null },
      { ...base, code: "CS 147", percent: 90, letter: "A-", units: 3, existingId: null, include: false, catalogId: "cat-1" },
    ];
    expect(toSaveRows(rows)).toEqual([{ existingId: "row-1", code: "CS 146", season: "Fall", year: "2026", letter: "B+", percent: "88.46", units: 4, catalogId: null }]);
  });
});
