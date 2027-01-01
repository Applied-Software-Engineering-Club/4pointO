import { describe, expect, it } from "vitest";
import type { UserCourse } from "../../backend/courses/userCourse";
import { blocksFor, classTimes, clockTime, hoursFor, shiftDay, weekLabel, weekOf } from "./week";

const course = (patch: Partial<UserCourse>) => ({ id: "c1", courseNumber: "CS 146", courseName: "Data structures", courseDays: "Mon Wed", courseStart: "10:00", courseEnd: "11:15", ...patch }) as UserCourse;
const event = { id: "e1", title: "Climbing", day: 0, start: 1080, end: 1140, color: "#6d28d9" };

describe("the week", () => {
  it("runs Monday to Sunday around any of its days", () => {
    for (const day of ["2026-10-19", "2026-10-22", "2026-10-25"]) expect(weekOf(day)).toEqual(["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25"]);
  });
  it("keeps whole days across the clock change", () => {
    expect(weekOf("2026-11-01")[0]).toBe("2026-10-26");
    expect(shiftDay("2026-10-26", 7)).toBe("2026-11-02");
  });
  it("is named by its dates, with the year only when it isn't this one", () => {
    expect(weekLabel(weekOf("2026-10-19"), "2026-10-19")).toBe("Oct 19 – 25");
    expect(weekLabel(weekOf("2026-10-28"), "2026-10-19")).toBe("Oct 26 – Nov 1");
    expect(weekLabel(weekOf("2026-12-31"), "2026-10-19")).toBe("Dec 28 – Jan 3, 2027");
    expect(weekLabel(weekOf("2027-01-13"), "2026-10-19")).toBe("Jan 11 – 17, 2027");
  });
});

describe("blocks", () => {
  it("puts a class on each day it meets, and Sunday's event last", () => {
    expect(blocksFor([course({})], [event]).map(({ id, col, start, end, kind }) => ({ id, col, start, end, kind }))).toEqual([
      { id: "class-c1-0", col: 0, start: 600, end: 675, kind: "class" },
      { id: "class-c1-2", col: 2, start: 600, end: 675, kind: "class" },
      { id: "e1", col: 6, start: 1080, end: 1140, kind: "event" },
    ]);
  });
  it("leaves out classes whose times aren't known, or make no sense", () => {
    expect(classTimes(course({ courseDays: "" }))).toBeNull();
    expect(classTimes(course({ courseDays: "by arrangement" }))).toBeNull();
    expect(classTimes(course({ courseStart: "" }))).toBeNull();
    expect(classTimes(course({ courseStart: "12:00", courseEnd: "11:00" }))).toBeNull();
    expect(classTimes(course({ courseDays: "TTh" }))).toEqual({ days: [1, 3], start: 600, end: 675 });
    expect(classTimes(course({ courseDays: "TuTh" }))).toEqual({ days: [1, 3], start: 600, end: 675 });
  });
  it("draws 8 to 9, and further for an early or late class", () => {
    expect(hoursFor([])).toEqual({ from: 480, to: 1260 });
    expect(hoursFor(blocksFor([course({ courseStart: "07:30", courseEnd: "08:45" }), course({ courseStart: "18:00", courseEnd: "21:45" })], []))).toEqual({ from: 420, to: 1320 });
  });
  it("writes times the way people say them", () => {
    expect([clockTime(0), clockTime(600), clockTime(720), clockTime(1275)]).toEqual(["12:00 AM", "10:00 AM", "12:00 PM", "9:15 PM"]);
  });
});
