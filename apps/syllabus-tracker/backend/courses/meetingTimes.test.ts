import { describe, expect, it } from "vitest";
import { classCode, cleanMeetingTimes, cleanNewClasses, courseDays, isBlank, meetingDays, meetingProblem, newClassProblem } from "./meetingTimes";

const id = "8b0f6a52-3c55-4d7e-9a36-5b8f3f2d1c4e";

describe("courseDays", () => {
  it("reads the compact day strings classes are stored with, including TuTh", () => {
    expect(courseDays("MWF")).toEqual([0, 2, 4]);
    expect(courseDays("MW")).toEqual([0, 2]);
    expect(courseDays("TTh")).toEqual([1, 3]);
    expect(courseDays("TuTh")).toEqual([1, 3]);
    expect(courseDays("TR")).toEqual([1, 3]);
    expect(courseDays("Tue Thu")).toEqual([1, 3]);
  });

  it("leaves out a schedule it cannot read", () => {
    expect(courseDays("")).toEqual([]);
    expect(courseDays("by arrangement")).toEqual([]);
  });
});

describe("meetingDays", () => {
  it("writes days the way the desktop reads them, in week order", () => {
    expect(meetingDays([2, 0])).toBe("Mon Wed");
    expect(meetingDays([1, 3, 1])).toBe("Tue Thu");
    expect(meetingDays([5])).toBe("Sat");
  });
});

describe("meetingProblem", () => {
  it("accepts days with a start and a later end", () => {
    expect(meetingProblem({ days: [0, 2], start: "10:30", end: "11:45" })).toBeNull();
  });

  it("says what's missing or wrong", () => {
    expect(meetingProblem({ days: [], start: "10:30", end: "11:45" })).toMatch(/days/);
    expect(meetingProblem({ days: [0], start: "10:30", end: "" })).toMatch(/starts and ends/);
    expect(meetingProblem({ days: [0], start: "12:00", end: "10:30" })).toMatch(/end after/);
  });

  it("knows an untouched class from a half-filled one", () => {
    expect(isBlank({ days: [], start: "", end: "" })).toBe(true);
    expect(isBlank({ days: [1], start: "", end: "" })).toBe(false);
  });
});

describe("cleanMeetingTimes", () => {
  it("keeps good times and drops anything malformed", () => {
    expect(cleanMeetingTimes([
      { id, days: [2, 0, 0], start: "10:30", end: "11:45" },
      { id: "not-an-id", days: [0], start: "10:30", end: "11:45" },
      { id, days: [7], start: "10:30", end: "11:45" },
      { id, days: [0], start: "25:00", end: "26:00" },
      { id, days: [0], start: "11:45", end: "10:30" },
      { id, days: "0", start: "10:30", end: "11:45" },
      null,
    ])).toEqual([{ id, days: [0, 2], start: "10:30", end: "11:45" }]);
    expect(cleanMeetingTimes("nope")).toEqual([]);
  });
});

describe("classes typed in during setup", () => {
  const blank = { title: "", days: [], start: "", end: "" };
  it("writes the code the way SJSU does", () => {
    expect(classCode(" cs146 ")).toBe("CS 146");
    expect(classCode("math   129a")).toBe("MATH 129A");
    expect(classCode("PHIL 134")).toBe("PHIL 134");
  });

  it("needs only a code; times are checked once any are filled in", () => {
    expect(newClassProblem({ code: "CS 146", ...blank })).toBeNull();
    expect(newClassProblem({ code: "  ", ...blank })).toBe("Add the class code, like CS 146.");
    expect(newClassProblem({ code: "CS 146", ...blank, days: [0] })).toBe("Add when it starts and ends.");
    expect(newClassProblem({ code: "CS 146", title: "", days: [0, 2], start: "10:00", end: "11:15" })).toBeNull();
  });

  it("lets through only whole classes, at most twelve", () => {
    expect(cleanNewClasses([
      { code: "cs146", title: " Algorithms ", days: [2, 0, 2], start: "10:00", end: "11:15" },
      { code: "", ...blank },
      { code: "CS 147", ...blank, days: [9] },
      { code: "STAT 95", ...blank, start: "12:00" },
    ])).toEqual([{ code: "CS 146", title: "Algorithms", days: [0, 2], start: "10:00", end: "11:15" }]);
    expect(cleanNewClasses(Array.from({ length: 20 }, () => ({ code: "CS 1", ...blank })))).toHaveLength(12);
    expect(cleanNewClasses("nope")).toEqual([]);
  });
});
