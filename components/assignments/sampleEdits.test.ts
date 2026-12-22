import { describe, expect, it } from "vitest";
import { applySampleEdits, isSampleEdits } from "./sampleEdits";

const lab = { id: "1", title: "Lab 5", dueDate: "2026-10-23T17:00:00", course: "CS 147", completed: false };
const quiz = { id: "2", title: "Quiz", dueDate: "2026-10-24", course: "CS 146", completed: false };
const courses = [{ id: "a", courseNumber: "CS 146" }, { id: "b", courseNumber: "CS 147" }];

describe("applySampleEdits", () => {
  it("shows what was changed and removed in Courses", () => {
    const edits = { "1": { title: "Lab 5b", dueDate: "2026-10-30", courseId: "a" } };
    expect(applySampleEdits([lab, quiz], { courses, removed: ["2"], edits })).toEqual([{ ...lab, title: "Lab 5b", dueDate: "2026-10-30", courseId: "a", course: "CS 146" }]);
  });

  it("keeps the time when the day didn't change", () => {
    const edits = { "1": { title: "Lab 5b", dueDate: "2026-10-23", courseId: "b" } };
    expect(applySampleEdits([lab], { courses, removed: [], edits })[0].dueDate).toBe("2026-10-23T17:00:00");
  });

  it("handles no date and no class", () => {
    const edits = { "1": { title: "Lab 5", dueDate: null, courseId: null } };
    expect(applySampleEdits([lab], { courses, removed: [], edits })[0]).toMatchObject({ dueDate: null, courseId: null, course: "Assignment" });
  });
});

describe("isSampleEdits", () => {
  it("accepts what Courses saves and nothing else", () => {
    expect(isSampleEdits({ day: "2026-10-19", courses, events: [], added: [], removed: [], edits: {} })).toBe(true);
    for (const bad of [null, [], {}, { courses, removed: [1], edits: {} }, { courses, removed: [], edits: { "1": { title: 4 } } }]) expect(isSampleEdits(bad)).toBe(false);
  });
});
