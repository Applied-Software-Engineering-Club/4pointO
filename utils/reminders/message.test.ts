import { describe, expect, it } from "vitest";
import { eveningReminder, morningReminder, type ReminderTask } from "./message";

const today = "2026-12-07"; // A Monday.
const task = (title: string, due: string, course: string | null = "CS 146"): ReminderTask => ({ title, course, due });

describe("morningReminder", () => {
  it("leads with what's due today, naming the first two", () => {
    expect(morningReminder([task("Lab 4", today), task("Quiz 6", today, "MATH 42"), task("Essay", today, null), task("Later", "2026-12-12")], today)).toEqual({
      title: "3 due today",
      body: "Lab 4 (CS 146), Quiz 6 (MATH 42) and 1 more.",
    });
  });

  it("adds an exam coming up and work still late", () => {
    expect(morningReminder([task("Lab 4", today), task("Midterm 2", "2026-12-10", "CS 147"), task("Reading", "2026-12-05")], today)).toEqual({
      title: "1 due today",
      body: "Lab 4 (CS 146). Midterm 2 is on Thursday. 1 still late.",
    });
  });

  it("leaves tomorrow to the evening reminder on a clear day", () => {
    expect(morningReminder([task("Problem set", "2026-12-08")], today)).toBeNull();
  });

  it("says when an exam is close even with nothing else due", () => {
    expect(morningReminder([task("Final exam", "2026-12-08", "PHIL 134")], today)).toEqual({
      title: "Final exam is tomorrow",
      body: "PHIL 134. Nothing else due today.",
    });
    expect(morningReminder([task("Final exam", "2026-12-09", "PHIL 134")], today)).toEqual({
      title: "Final exam is on Wednesday",
      body: "PHIL 134. Nothing else due today.",
    });
  });

  it("stays quiet when there's nothing worth a notification", () => {
    expect(morningReminder([], today)).toBeNull();
    expect(morningReminder([task("Project", "2026-12-15"), task("Old quiz", "2026-11-20")], today)).toBeNull();
    // A final project isn't an exam.
    expect(morningReminder([task("Final project", "2026-12-09")], today)).toBeNull();
  });
});

describe("eveningReminder", () => {
  it("names what's due tomorrow, and an exam later in the week", () => {
    expect(eveningReminder([task("Problem set 6", "2026-12-08", "MATH 129A"), task("Lab 4", "2026-12-08", "CS 147"), task("Midterm 2", "2026-12-11", "CS 147")], today)).toEqual({
      title: "2 due tomorrow",
      body: "Problem set 6 (MATH 129A) and Lab 4 (CS 147). Midterm 2 is on Friday.",
    });
  });

  it("leads with an exam tomorrow, then what else is due", () => {
    expect(eveningReminder([task("Midterm 2", "2026-12-08", "CS 147"), task("Lab 4", "2026-12-08")], today)).toEqual({
      title: "Midterm 2 is tomorrow",
      body: "CS 147. Also due: Lab 4 (CS 146).",
    });
    expect(eveningReminder([task("Final exam", "2026-12-08", null)], today)).toEqual({ title: "Final exam is tomorrow", body: "Nothing else due tomorrow." });
  });

  it("stays quiet when nothing is due tomorrow", () => {
    expect(eveningReminder([], today)).toBeNull();
    // Due today, late, or further off: the morning reminder has those.
    expect(eveningReminder([task("Lab 4", today), task("Reading", "2026-12-05"), task("Midterm 2", "2026-12-10")], today)).toBeNull();
  });
});
