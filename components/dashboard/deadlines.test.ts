import { describe, expect, it } from "vitest";
import { buildNotices, daysUntil, isExam } from "./deadlines";
import type { DashboardAssignment } from "./model";

const task = (id: string, title: string, dueDate: string | null, completed = false): DashboardAssignment => ({ id, title, course: "CS 146", dueDate, completed });
const today = "2026-10-19";

describe("deadlines", () => {
  it("counts calendar days, with or without a time", () => {
    expect(daysUntil("2026-10-19T23:59:00", today)).toBe(0);
    expect(daysUntil("2026-10-21", today)).toBe(2);
    expect(daysUntil("2026-10-18", today)).toBe(-1);
  });

  it("knows an exam from a final project", () => {
    expect(isExam("Midterm 2")).toBe(true);
    expect(isExam("Final Exam")).toBe(true);
    expect(isExam("Project final report due")).toBe(false);
    expect(isExam("Final project demo")).toBe(false);
  });

  it("lists late and soon work, then the next exam, and skips the rest", () => {
    const notices = buildNotices([
      task("a", "Lab 3", "2026-10-17"),
      task("b", "Lab 0", "2026-10-01"),
      task("c", "Graph problem set", "2026-10-19T23:59:00"),
      task("d", "Reading", "2026-10-21"),
      task("e", "Essay", "2026-10-28"),
      task("f", "Midterm 2", "2026-11-09"),
      task("g", "Final Exam", "2026-12-10"),
      task("h", "Done already", "2026-10-19", true),
      task("i", "Someday", null),
    ], today);
    expect(notices.map((notice) => [notice.title, notice.tone, notice.when])).toEqual([
      ["Lab 3", "late", "2 days late"],
      ["Graph problem set", "today", "Due today"],
      ["Reading", "soon", "In 2 days"],
      ["Midterm 2", "exam", "In 21 days"],
    ]);
  });
});
