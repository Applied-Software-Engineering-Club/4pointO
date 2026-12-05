import { describe, expect, it } from "vitest";
import { currentTerm, letterFor, parseCanvasGrades } from "./canvasGrades";

const today = "2026-12-04";
const pick = (rows: ReturnType<typeof parseCanvasGrades>) => rows.map(({ code, percent, letter, estimated, note }) => ({ code, percent, letter, estimated, note }));

describe("letterFor", () => {
  it("uses the usual SJSU cutoffs", () => {
    expect(letterFor(97)).toBe("A+");
    expect(letterFor(93)).toBe("A");
    expect(letterFor(92.99)).toBe("A-");
    expect(letterFor(80)).toBe("B-");
    expect(letterFor(60)).toBe("D-");
    expect(letterFor(59.9)).toBe("F");
  });
});

describe("currentTerm", () => {
  it("is Fall from July and Spring before it", () => {
    expect(currentTerm("2026-12-04")).toEqual({ season: "Fall", year: "2026" });
    expect(currentTerm("2027-02-01")).toEqual({ season: "Spring", year: "2027" });
  });
});

describe("parseCanvasGrades", () => {
  it("reads the website's Grades table, with percents, letters and classes not graded yet", () => {
    const text = "Course\tGrade\nCS 146 Data Structures Sec 03 Fall 2026\t93.2%\nCMPE 131-02 Software Engineering\tA- (91.05%)\nPHIL 134 Ethics\t--";
    const rows = parseCanvasGrades(text, today);
    expect(pick(rows)).toEqual([
      { code: "CS 146", percent: 93.2, letter: "A", estimated: true, note: "" },
      { code: "CMPE 131", percent: 91.05, letter: "A-", estimated: false, note: "" },
      { code: "PHIL 134", percent: null, letter: null, estimated: false, note: "no-grade" },
    ]);
    expect(rows[0]).toMatchObject({ title: "Data Structures", season: "Fall", year: "2026", units: null });
  });

  it("finds a grade on the line after its class, as the Canvas app lays it out", () => {
    expect(pick(parseCanvasGrades("MATH 42 Discrete Math\n88.4%\nSTAT 95\nB+", today))).toEqual([
      { code: "MATH 42", percent: 88.4, letter: "B+", estimated: true, note: "" },
      { code: "STAT 95", percent: null, letter: "B+", estimated: false, note: "" },
    ]);
  });

  it("ignores lines that aren't a class, and keeps the first of a repeated class", () => {
    const text = "Grades for Maya\nCourses I'm Taking\nTotal 93.2%\nGPA 3.5\nCS 146\t93%\nCS 146 Lab\t95%";
    expect(pick(parseCanvasGrades(text, today))).toEqual([{ code: "CS 146", percent: 93, letter: "A", estimated: true, note: "" }]);
  });

  it("holds extra credit at 100% and rounds to two decimals", () => {
    expect(pick(parseCanvasGrades("CS 151\t104.5%\nCS 152\t88.456%", today))).toEqual([
      { code: "CS 151", percent: 100, letter: "A+", estimated: true, note: "capped" },
      { code: "CS 152", percent: 88.46, letter: "B+", estimated: true, note: "" },
    ]);
  });
});
