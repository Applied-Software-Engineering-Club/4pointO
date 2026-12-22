import { describe, expect, it } from "vitest";
import { nextWeek, parseQuickAdd, tomorrow } from "./quickAdd";

const courses = [
  { id: "a", code: "CS 146" }, { id: "b", code: "CS 147" }, { id: "c", code: "MATH 129A" }, { id: "d", code: "MATH 129" }, { id: "e", code: "STAT 95" },
];
// A Monday, like the demo's day.
const today = "2026-10-19";
const read = (text: string, extra: Partial<Parameters<typeof parseQuickAdd>[1]> = {}) => {
  const { title, courseId, dueDate } = parseQuickAdd(text, { today, courses, ...extra });
  return [title, courseId, dueDate];
};

describe("parseQuickAdd", () => {
  it("picks out the class, the day and the time", () => {
    expect(read("Lab 5 CS 147 Fri 5pm")).toEqual(["Lab 5 (5 PM)", "b", "2026-10-23"]);
    expect(read("Lab 5 for cs147, due on Friday at 5:30 pm")).toEqual(["Lab 5 (5:30 PM)", "b", "2026-10-23"]);
    expect(read("fri 5pm cs-147 Lab 5")).toEqual(["Lab 5 (5 PM)", "b", "2026-10-23"]);
  });

  it("leaves a plain title alone", () => {
    expect(read("Read chapter 4")).toEqual(["Read chapter 4", null, null]);
    expect(read("Essay due by hand")).toEqual(["Essay due by hand", null, null]);
    expect(read("  ")).toEqual(["", null, null]);
  });

  it("takes the longest class that matches, and never part of a longer number", () => {
    expect(read("Quiz math 129a")).toEqual(["Quiz", "c", null]);
    expect(read("Quiz MATH 129")).toEqual(["Quiz", "d", null]);
    expect(read("Quiz CS 1467")).toEqual(["Quiz CS 1467", null, null]);
  });

  it("knows the usual ways to say a day", () => {
    const day = (text: string) => read(`HW ${text}`)[2];
    expect(day("today")).toBe("2026-10-19");
    expect(day("tonight")).toBe("2026-10-19");
    expect(day("tomorrow")).toBe("2026-10-20");
    expect(day("tmrw")).toBe("2026-10-20");
    expect(day("thurs")).toBe("2026-10-22");
    expect(day("next fri")).toBe("2026-10-30");
    expect(day("next week")).toBe("2026-10-26");
    expect(day("in 3 days")).toBe("2026-10-22");
    expect(day("in 2 weeks")).toBe("2026-11-02");
    expect(day("Oct 30")).toBe("2026-10-30");
    expect(day("november 3rd")).toBe("2026-11-03");
    expect(day("3 Nov")).toBe("2026-11-03");
    expect(day("11/3")).toBe("2026-11-03");
    expect(day("11/3/26")).toBe("2026-11-03");
    expect(day("2026-11-03")).toBe("2026-11-03");
  });

  it("reads a weekday as the next one, a week away when it's today", () => {
    expect(read("HW mon")[2]).toBe("2026-10-26");
    expect(read("HW sun")[2]).toBe("2026-10-25");
    expect(read("HW sun", { today: "2026-10-25" })[2]).toBe("2026-11-01");
    expect(read("HW next mon", { today: "2026-10-25" })[2]).toBe("2026-10-26");
  });

  it("goes to next year for a month that has gone by, but keeps a day just missed", () => {
    expect(read("HW Jan 20")[2]).toBe("2027-01-20");
    expect(read("HW Oct 15")[2]).toBe("2026-10-15");
  });

  it("isn't fooled by days that don't exist", () => {
    expect(read("Problems 13/40")).toEqual(["Problems 13/40", null, null]);
    expect(read("HW Feb 30")).toEqual(["HW Feb 30", null, null]);
  });

  it("uses the last day in the line, so a day in the title can stay", () => {
    expect(read("SAT prep fri")).toEqual(["SAT prep", null, "2026-10-23"]);
  });

  it("takes a time alone as today", () => {
    expect(read("Lab report 11:59pm")).toEqual(["Lab report (11:59 PM)", null, "2026-10-19"]);
    expect(read("Lab report by midnight tomorrow")).toEqual(["Lab report (midnight)", null, "2026-10-20"]);
    expect(read("Lab report fri at 17:00")).toEqual(["Lab report (5 PM)", null, "2026-10-23"]);
    expect(read("Lab 99pm")).toEqual(["Lab 99pm", null, null]);
  });

  it("puts the words back when the student clears what they matched", () => {
    expect(read("SAT prep", { skip: { date: true } })).toEqual(["SAT prep", null, null]);
    expect(read("CS 147 review fri", { skip: { course: true } })).toEqual(["CS 147 review", null, "2026-10-23"]);
  });

  it("gives an empty title when there's nothing left to call it", () => {
    expect(read("CS 147 fri")).toEqual(["", "b", "2026-10-23"]);
  });
});

describe("shortcuts", () => {
  it("tomorrow and the Monday after", () => {
    expect(tomorrow("2026-10-31")).toBe("2026-11-01");
    expect(nextWeek("2026-10-19")).toBe("2026-10-26");
    expect(nextWeek("2026-10-25")).toBe("2026-10-26");
  });
});
