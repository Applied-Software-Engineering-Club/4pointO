import { describe, expect, it } from "vitest";
import { campusDay, isFunnelStep, isReturnVisit, markCounted } from "./steps";
import { cleanRows, sampleFunnel, summarize } from "./report";

describe("counting the funnel", () => {
  it("counts a step once per mark from a browser", () => {
    const first = markCounted({}, "visit:", "2026-12-16");
    expect(first).toEqual({ "visit:": "2026-12-16" });
    expect(markCounted(first!, "visit:", "2026-12-16")).toBeNull();
    expect(markCounted(first!, "visit:", "2026-12-17")).toEqual({ "visit:": "2026-12-17" });
  });

  it("knows its steps, campus time, and what counts as coming back", () => {
    expect(isFunnelStep("signup")).toBe(true);
    expect(isFunnelStep("purchase")).toBe(false);
    expect(campusDay(new Date("2026-12-17T06:30:00Z"))).toBe("2026-12-16");
    expect(isReturnVisit("2026-12-10", "2026-12-10")).toBe(false);
    expect(isReturnVisit("2026-12-10", "2026-12-11")).toBe(true);
    expect(isReturnVisit("2026-12-10", "2026-12-17")).toBe(true);
    expect(isReturnVisit("2026-12-10", "2026-12-18")).toBe(false);
  });
});

describe("the numbers page", () => {
  const rows = cleanRows([
    { day: "2026-12-16", step: "visit", source: "", count: 100 },
    { day: "2026-12-15", step: "visit", source: "", count: 100 },
    { day: "2026-12-16", step: "sample", source: "", count: 120 },
    { day: "2026-12-16", step: "signup", source: "", count: 30 },
    { day: "2026-12-16", step: "setup", source: "", count: 21 },
    { day: "2026-12-16", step: "invite_view", source: "CS 146", count: 9 },
    { day: "2026-12-15", step: "invite_view", source: "STAT 95", count: 4 },
    { day: "2026-12-16", step: "invite_added", source: "CS 146", count: 3 },
    { day: "2026-12-16", step: "nonsense", source: "", count: 5 },
    { day: "yesterday", step: "visit", source: "", count: 5 },
  ]);

  it("keeps only rows shaped right", () => {
    expect(rows).toHaveLength(8);
  });

  it("puts each step against the one before", () => {
    const { funnel } = summarize(rows, "2026-12-16");
    expect(funnel.map((item) => [item.step, item.count, item.ofBefore])).toEqual([
      ["visit", 200, null], ["sample", 120, 60], ["signup", 30, 25], ["setup", 21, 70], ["return", 0, 0],
    ]);
  });

  it("lists invites by class, and the last two weeks newest first with empty days", () => {
    const { invites, days } = summarize(rows, "2026-12-16");
    expect(invites).toEqual({ opened: 13, added: 3, classes: [{ code: "CS 146", opened: 9, added: 3 }, { code: "STAT 95", opened: 4, added: 0 }] });
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ day: "2026-12-16", counts: { visit: 100, sample: 120, signup: 30, setup: 21, return: 0, invite_view: 9 } });
    expect(days[13].day).toBe("2026-12-03");
    expect(days[13].counts.visit).toBe(0);
  });

  it("has sample numbers for the demo, a month of them", () => {
    expect(new Set(sampleFunnel("2026-12-16").map((row) => row.day)).size).toBe(30);
  });
});
