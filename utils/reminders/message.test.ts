import { describe, expect, it } from "vitest";
import { morningReminder, type ReminderTask } from "./message";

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

  it("looks to tomorrow on a clear day", () => {
    expect(morningReminder([task("Problem set", "2026-12-08")], today)).toEqual({
      title: "Nothing due today · 1 tomorrow",
      body: "Problem set (CS 146).",
    });
  });

  it("says when an exam is close even with nothing else due", () => {
    expect(morningReminder([task("Final exam", "2026-12-08", "PHIL 134")], today)).toEqual({
      title: "Nothing due today · 1 tomorrow",
      body: "Final exam (PHIL 134).",
    });
    expect(morningReminder([task("Final exam", "2026-12-09", "PHIL 134")], today)).toEqual({
      title: "Final exam is on Wednesday",
      body: "PHIL 134. Nothing else due today or tomorrow.",
    });
  });

  it("stays quiet when there's nothing worth a notification", () => {
    expect(morningReminder([], today)).toBeNull();
    expect(morningReminder([task("Project", "2026-12-15"), task("Old quiz", "2026-11-20")], today)).toBeNull();
    // A final project isn't an exam.
    expect(morningReminder([task("Final project", "2026-12-09")], today)).toBeNull();
  });
});
