import { describe, expect, it } from "vitest";
import { emptyDashboard, type DashboardData } from "./model";
import { sampleFor } from "./sample";

// A Monday sample, like the real one: a class at 10, work due that day, an exam on Friday.
const sample: DashboardData = {
  ...emptyDashboard("2026-10-19"),
  name: "Maya", term: "Fall 2026", signedIn: true,
  assignments: [
    { id: "a", title: "Problem set", course: "CS 146", dueDate: "2026-10-19T23:59:00", completed: false },
    { id: "b", title: "Midterm", course: "CS 147", dueDate: "2026-10-23T10:30:00", completed: false },
    { id: "c", title: "Reading", course: "PHIL 134", dueDate: "2026-10-18", completed: true },
    { id: "d", title: "Someday", course: "STAT 95", dueDate: null, completed: false },
  ],
  events: [{ id: "class", title: "Algorithms", day: 0, start: 600, end: 675, kind: "class" }, { id: "review", title: "Review", day: 4, start: 900, end: 960, kind: "study" }],
  nextClass: { title: "Algorithms", code: "CS 146", professor: "Prof. Rivera", time: "10:00–11:15 AM", location: "MQH 225", status: "Up next · Monday" },
};

describe("sampleFor", () => {
  it("moves every date to today, keeping how far off each one is", () => {
    const moved = sampleFor(sample, "2026-12-04");
    expect(moved.date).toBe("2026-12-04");
    expect(moved.assignments.map((task) => task.dueDate)).toEqual(["2026-12-04T23:59:00", "2026-12-08T10:30:00", "2026-12-03", null]);
  });

  it("turns the week so the sample's busy day lands on today", () => {
    const moved = sampleFor(sample, "2026-12-04"); // A Friday.
    expect(moved.events.map((event) => event.day)).toEqual([4, 1]);
    expect(moved.nextClass?.status).toBe("Up next · Friday");
  });

  it("is a visitor's view: not signed in, never a new account", () => {
    const moved = sampleFor(sample, "2027-02-10");
    expect(moved).toMatchObject({ signedIn: false, firstRun: false, name: "Maya", term: "Spring 2027" });
  });

  it("works back in time too, and across a daylight-saving change", () => {
    expect(sampleFor(sample, "2026-10-12").assignments[0].dueDate).toBe("2026-10-12T23:59:00");
    expect(sampleFor(sample, "2026-11-02").assignments[1].dueDate).toBe("2026-11-06T10:30:00");
  });
});
