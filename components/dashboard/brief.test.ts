import { describe, expect, it } from "vitest";
import { dailyBrief, type BriefInput } from "./brief";
import type { DashboardAssignment } from "./model";

const today = "2026-10-19"; // a Monday
let id = 0;
const task = (title: string, course: string, dueDate: string, completed = false): DashboardAssignment => ({ id: `t${id++}`, title, course, dueDate, completed });
const brief = (assignments: DashboardAssignment[], extra: Partial<BriefInput> = {}) => dailyBrief({ assignments, courses: [], grading: {}, today, classesToday: 0, ...extra });

describe("dailyBrief", () => {
  it("names the one thing due today, with its time", () => {
    expect(brief([task("Graph problem set", "CS 146", "2026-10-19T23:59:00")])).toBe("Graph problem set for CS 146 is due today at 11:59 PM.");
  });

  it("counts several things due today and starts with the earliest", () => {
    expect(brief([task("Lab 4", "CS 147", "2026-10-19T18:00:00"), task("Quiz", "STAT 95", "2026-10-19T17:00:00")])).toBe("2 things are due today, starting with Quiz at 5 PM.");
  });

  it("counts something whose time today has passed as late", () => {
    const work = [task("Quiz", "STAT 95", "2026-10-19T17:00:00"), task("Lab 4", "CS 147", "2026-10-19T23:59:00")];
    expect(brief(work, { minute: 19 * 60 })).toBe("Quiz for STAT 95 was due at 5 PM. Lab 4 for CS 147 is due today at 11:59 PM.");
  });

  it("leads with late work, then today", () => {
    expect(brief([task("Essay", "PHIL 134", "2026-10-17"), task("Lab 4", "CS 147", "2026-10-19")])).toBe("Essay for PHIL 134 was due 2 days ago. Lab 4 for CS 147 is due today.");
  });

  it("with nothing today, says what's next and when", () => {
    expect(brief([task("Worksheet", "MATH 129A", "2026-10-21T23:59:00")])).toBe("Nothing due today. Next up: Worksheet for MATH 129A, on Wednesday.");
  });

  it("adds an exam coming up, course first", () => {
    expect(brief([task("Lab 4", "CS 147", "2026-10-19"), task("Midterm 2", "CS 147", "2026-10-23T10:30:00")])).toBe("Lab 4 for CS 147 is due today. CS 147 Midterm 2 is on Friday.");
  });

  it("says what's needed on a final when the grade and the final's weight are known", () => {
    const text = brief([task("Final exam", "CS 146", "2026-10-28")], {
      courses: [{ id: "c", code: "CS 146", title: "", grade: "", percent: 84 }],
      grading: { CS146: { grading: [], cutoffs: [], finalWeight: 30 } },
    });
    // (87 - 84 × .7) / .3 = 94% for a B+; an A- would need 104%.
    expect(text).toBe("Nothing due today. Next up: CS 146 Final exam, in 9 days, and you need 94% on it for a B+.");
  });

  it("ignores finished work and says when nothing is coming", () => {
    expect(brief([task("Lab 4", "CS 147", "2026-10-19", true)], { classesToday: 2 })).toBe("Nothing due in the next two weeks. 2 classes today.");
  });

  it("leaves out the placeholder course of an unfiled assignment", () => {
    expect(brief([task("Reading", "Assignment", "2026-10-20")])).toBe("Nothing due today. Reading is due tomorrow.");
  });
});
