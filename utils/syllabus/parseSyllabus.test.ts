import { describe, expect, it } from "vitest";
import { finalWeightOf, neededOnFinal } from "../../components/dashboard/finals";
import { parseSyllabus } from "./parseSyllabus";

const sample = `San José State University
Data Structures and Algorithms
CS 146
Fall 2026
Instructor: Prof. Elena Rivera
Email: elena.rivera@sjsu.edu
Class meeting times: Mon/Wed 10:00 - 11:15 am
Office hours: Tue/Thu 1:30-2:30 pm

Grading
Homework (8) ............ 20%
Quizzes                   10%
Midterm Exams (2 x 15%)   30%
Project                   15%
Final Exam                25%

Late work loses 10% per day.

Grade scale
A 93-100   A- 90-92.9   B+ 87-89.9
B 83-86.9  B- 80-82.9   C+ 77-79.9
C 73-76.9  D 60-69.9    F below 60

Schedule
Week 3  Wed, Sep 9    Homework 1 due
Week 8  10/21         Project proposal due
        Dec 2         Project final report due
Final Exam: Thursday, December 10, 9:45 am`;

describe("parseSyllabus", () => {
  const parsed = parseSyllabus(sample, new Date("2026-08-20T12:00:00"));

  it("reads the course header and meeting time", () => {
    expect(parsed).toMatchObject({ courseNumber: "CS 146", courseName: "Data Structures and Algorithms", term: "Fall 2026", courseDays: "Mon/Wed", courseStart: "10:00", courseEnd: "11:15" });
  });

  it("reads the grading breakdown and ignores late penalties", () => {
    expect(parsed.grading).toEqual([
      { name: "Homework", weight: 20 },
      { name: "Quizzes", weight: 10 },
      { name: "Midterm Exams", weight: 30 },
      { name: "Project", weight: 15 },
      { name: "Final Exam", weight: 25 },
    ]);
    expect(finalWeightOf(parsed.grading)).toBe(25);
  });

  it("reads letter cutoffs from a multi-column scale", () => {
    expect(parsed.cutoffs.map((cutoff) => `${cutoff.letter}${cutoff.min}`)).toEqual(["A93", "A-90", "B+87", "B83", "B-80", "C+77", "C73", "D60"]);
  });

  it("reads dated deadlines with clean titles", () => {
    expect(parsed.dates).toEqual([
      { title: "Homework 1 due", date: "2026-09-09", kind: "assignment" },
      { title: "Project proposal due", date: "2026-10-21", kind: "project" },
      { title: "Project final report due", date: "2026-12-02", kind: "project" },
      { title: "Final Exam", date: "2026-12-10", kind: "exam" },
    ]);
  });

  it("puts a Spring syllabus's December dates in the year before", () => {
    const spring = parseSyllabus("Spring 2027\nDec 15 Homework 0 due\nFeb 3 Quiz 1", new Date("2026-12-01T12:00:00"));
    expect(spring.dates.map((item) => item.date)).toEqual(["2026-12-15", "2027-02-03"]);
  });

  it("returns nothing it can't trust", () => {
    expect(parseSyllabus("Office hours by appointment.\nAttendance is 5% of nothing.")).toMatchObject({ grading: [], cutoffs: [], dates: [] });
  });
});

describe("neededOnFinal", () => {
  it("solves for the final score", () => {
    expect(neededOnFinal(91, 25, 93)).toBeCloseTo(99);
    expect(neededOnFinal(95, 40, 93)).toBeCloseTo(90);
  });
  it("goes past 100 when the grade is out of reach and below 0 when it's locked in", () => {
    expect(neededOnFinal(80, 20, 93)).toBeGreaterThan(100);
    expect(neededOnFinal(98, 10, 80)).toBeLessThan(0);
  });
});
