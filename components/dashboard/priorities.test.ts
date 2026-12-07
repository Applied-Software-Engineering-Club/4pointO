import { describe, expect, it } from "vitest";
import { pickNext } from "./priorities";
import type { DashboardAssignment } from "./model";

const task = (id: string, title: string, dueDate: string | null, completed = false): DashboardAssignment => ({ id, title, course: "CS 146", dueDate, completed });
const today = "2026-10-19";
const picked = (tasks: DashboardAssignment[]) => pickNext(tasks, today).map((pick) => [pick.task.title, pick.reason]);

describe("pickNext", () => {
  it("puts recent late work first, then what's due soonest", () => {
    expect(picked([
      task("a", "Reading", "2026-10-22"),
      task("b", "Lab 3", "2026-10-18"),
      task("c", "Problem set", "2026-10-19T23:59:00"),
      task("d", "Quiz prep", "2026-10-20"),
    ])).toEqual([
      ["Lab 3", "Due yesterday"],
      ["Problem set", "Due today"],
      ["Quiz prep", "Due tomorrow"],
    ]);
  });

  it("starts exams and projects earlier than homework due the same day", () => {
    expect(picked([
      task("a", "Worksheet", "2026-10-23"),
      task("b", "Midterm 2", "2026-10-23T10:30:00"),
      task("c", "Final project", "2026-10-23"),
    ])).toEqual([
      ["Midterm 2", "Exam in 4 days"],
      ["Final project", "Project due in 4 days"],
      ["Worksheet", "Due in 4 days"],
    ]);
  });

  it("keeps an exam this week on the list even on a busy day", () => {
    expect(picked([
      task("a", "Graph problem set", "2026-10-19T23:59:00"),
      task("b", "Probability practice", "2026-10-19T17:00:00"),
      task("c", "Cache simulator", "2026-10-19T18:00:00"),
      task("d", "Eigenvalues worksheet", "2026-10-21T23:59:00"),
      task("e", "Midterm 2", "2026-10-23T10:30:00"),
    ])).toEqual([
      ["Probability practice", "Due today"],
      ["Cache simulator", "Due today"],
      ["Midterm 2", "Exam in 4 days"],
    ]);
  });

  it("skips finished, undated, long-past and far-off work", () => {
    expect(picked([
      task("a", "Done already", "2026-10-19", true),
      task("b", "Someday", null),
      task("c", "Lab 0", "2026-10-10"),
      task("d", "Final Exam", "2026-12-10"),
      task("e", "Essay", "2026-10-30"),
    ])).toEqual([["Essay", "Paper due in 11 days"]]);
  });

  it("says when an exam is today or tomorrow", () => {
    expect(picked([task("a", "Final Exam", "2026-10-20"), task("b", "Quiz 4", "2026-10-16")])).toEqual([
      ["Quiz 4", "3 days late"],
      ["Final Exam", "Exam tomorrow"],
    ]);
  });

  it("with the time of day, counts hours today and puts work whose time has passed first", () => {
    const tasks = [task("a", "Lab 4", "2026-10-19T23:59:00"), task("b", "Quiz", "2026-10-19T17:00:00"), task("c", "Midterm", "2026-10-19T20:00:00")];
    expect(pickNext(tasks, today, 3, 18 * 60).map((pick) => [pick.task.title, pick.reason, pick.tone])).toEqual([
      ["Quiz", "1 hr late", "late"],
      ["Midterm", "Exam in 2 hr", "today"],
      ["Lab 4", "Due in 5 hr", "today"],
    ]);
  });
});
