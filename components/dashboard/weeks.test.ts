import { describe, expect, it } from "vitest";
import { busiestWeek, weekName, weekSummary, weeksAhead } from "./weeks";
import type { DashboardAssignment } from "./model";

const today = "2026-10-21"; // a Wednesday
let id = 0;
const task = (title: string, dueDate: string, completed = false): DashboardAssignment => ({ id: `t${id++}`, title, course: "CS 146", dueDate, completed });

describe("weeksAhead", () => {
  it("is empty when nothing is due", () => {
    expect(weeksAhead([task("Lab", "2026-10-19", false), task("Quiz", "2026-10-30", true)], today)).toEqual([]);
  });

  it("starts this Monday, runs to the last due week, and weighs exams and projects", () => {
    const weeks = weeksAhead([
      task("Lab 4", "2026-10-22"),
      task("Midterm", "2026-11-03T10:00:00"),
      task("Final project", "2026-11-05"),
      task("Final exam", "2026-12-14"),
    ], today);
    expect(weeks).toHaveLength(9);
    expect(weeks[0].start).toBe("2026-10-19");
    expect(weeks.map((week) => week.load)).toEqual([1, 0, 5, 0, 0, 0, 0, 0, 3]);
    expect(busiestWeek(weeks)).toBe(2);
    expect(weekSummary(weeks[2])).toBe("1 exam and 1 project");
    expect(weekSummary(weeks[1])).toBe("Nothing due");
    expect([weekName(weeks[0], 0), weekName(weeks[1], 1), weekName(weeks[2], 2)]).toEqual(["This week", "Next week", "Week of Nov 2"]);
  });

  it("shows at least six weeks, leaves out past work, and stops at sixteen", () => {
    expect(weeksAhead([task("Lab", "2026-10-20"), task("Quiz", "2026-10-23")], today)).toHaveLength(6);
    expect(weeksAhead([task("Quiz", "2026-10-23"), task("Far off", "2027-06-01")], today)).toHaveLength(6);
  });

  it("says other assignments apart from exams", () => {
    const [week] = weeksAhead([task("Midterm", "2026-10-22"), task("Lab", "2026-10-23"), task("Reading", "2026-10-24")], today);
    expect(weekSummary(week)).toBe("1 exam and 2 other assignments");
  });
});
