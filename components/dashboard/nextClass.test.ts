import { describe, expect, it } from "vitest";
import { nextClassFrom, type ClassSlot } from "./nextClass";

const slot = (day: number, start: number, end: number, code: string): ClassSlot => ({ day, start, end, code, title: code, professor: "", location: "" });
const week = [slot(0, 600, 675, "CS 146"), slot(2, 780, 855, "MATH 42")];

describe("nextClassFrom", () => {
  it("is the class later today", () => {
    expect(nextClassFrom(week, 0, 9 * 60)).toMatchObject({ code: "CS 146", status: "Up next · Today", time: "10:00–11:15 AM" });
  });
  it("is the class on right now", () => {
    expect(nextClassFrom(week, 0, 10 * 60 + 5)).toMatchObject({ code: "CS 146", status: "On now" });
  });
  it("skips one that has ended, naming the day, and crosses noon in its time", () => {
    expect(nextClassFrom(week, 0, 20 * 60)).toMatchObject({ code: "MATH 42", status: "Up next · Wednesday", time: "1:00–2:15 PM" });
    expect(nextClassFrom(week, 1, 20 * 60)).toMatchObject({ code: "MATH 42", status: "Up next · Tomorrow" });
  });
  it("wraps around to next week", () => {
    expect(nextClassFrom(week, 4, 12 * 60)).toMatchObject({ code: "CS 146", status: "Up next · Monday" });
    expect(nextClassFrom([slot(0, 690, 765, "X")], 0, 9 * 60)?.time).toBe("11:30 AM–12:45 PM");
  });
  it("is nothing without classes", () => {
    expect(nextClassFrom([], 0, 600)).toBeNull();
  });
});
