import { describe, expect, it } from "vitest";
import { cleanMeetingTimes, isBlank, meetingDays, meetingProblem } from "./meetingTimes";

const id = "8b0f6a52-3c55-4d7e-9a36-5b8f3f2d1c4e";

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
