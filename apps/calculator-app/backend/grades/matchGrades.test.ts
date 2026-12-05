import { describe, expect, it } from "vitest";
import type { DisplayUserCourse } from "../courses/listUserCourses";
import type { TranscriptCourse } from "../../../course-planner/backend/parseTranscript";
import type { FoundGrade } from "./canvasGrades";
import { matchGrades, transcriptGrades } from "./matchGrades";

const grade = (code: string, more: Partial<FoundGrade> = {}): FoundGrade => ({
  code, title: "", season: "Fall", year: "2026", percent: 96.5, letter: "A", estimated: true, units: null, note: "", ...more,
});
const course = (id: string, courseName: string, more: Partial<DisplayUserCourse> = {}): DisplayUserCourse => ({
  id, courseName, season: "Fall", year: "2026", letterGrade: "B+", percentGrade: "88", credits: "4", ...more,
});
const transcript = (code: string, letterGrade: string, more: Partial<TranscriptCourse> = {}): TranscriptCourse => ({
  code, title: "", units: "4", letterGrade, points: "", season: "Spring", year: "2025", attemptedUnits: "", gpaUnits: "", earnedUnits: "", ...more,
});

describe("matchGrades", () => {
  it("updates a class already in Grades, even under a longer name, and shows what it was", () => {
    const [row] = matchGrades([grade("CS 146")], [course("row-1", "CS 146 - Data Structures")], {});
    expect(row).toMatchObject({ existingId: "row-1", previous: "B+ · 88%", units: 4, unitsGuessed: false, include: true, catalogId: null, key: "Fall-2026-CS 146" });
  });

  it("doesn't match the same class in another semester, or a longer course number", () => {
    const rows = matchGrades([grade("CS 146", { season: "Spring", year: "2027" }), grade("CS 14")], [course("row-1", "CS 146")], {});
    expect(rows.map((row) => row.existingId)).toEqual([null, null]);
  });

  it("takes a new class's units from the catalog, or guesses 3 and says so", () => {
    const [known, unknown] = matchGrades([grade("CS 146"), grade("CS 999")], [], { "CS 146": { id: "cat-1", units: 3 } });
    expect(known).toMatchObject({ units: 3, unitsGuessed: false, catalogId: "cat-1", previous: "" });
    expect(unknown).toMatchObject({ units: 3, unitsGuessed: true, catalogId: null });
  });

  it("keeps the units a transcript gives", () => {
    const [row] = matchGrades([grade("CS 46A", { units: 4 })], [], { "CS 46A": { id: "cat-2", units: 3 } });
    expect(row).toMatchObject({ units: 4, unitsGuessed: false });
  });

  it("leaves rows with no grade, or a grade GPA doesn't count, unticked", () => {
    const rows = matchGrades([grade("PHIL 134", { note: "no-grade" }), grade("KIN 1", { note: "not-counted" })], [], {});
    expect(rows.map((row) => row.include)).toEqual([false, false]);
  });
});

describe("transcriptGrades", () => {
  it("turns transcript courses into final grades with their units", () => {
    expect(transcriptGrades([transcript("CS 46A", "B")])).toEqual([
      { code: "CS 46A", title: "", season: "Spring", year: "2025", percent: null, letter: "B", estimated: false, units: 4, note: "" },
    ]);
  });

  it("marks grades GPA doesn't count, and courses with no grade yet", () => {
    const rows = transcriptGrades([transcript("KIN 1", "P"), transcript("CS 47", "IP"), transcript("CS 49J", "RP"), transcript("CS 146", "", { season: "Fall", year: "2026" })]);
    expect(rows.map((row) => row.note)).toEqual(["not-counted", "not-counted", "not-counted", "no-grade"]);
    expect(rows.map((row) => row.letter)).toEqual([null, null, null, null]);
  });
});
