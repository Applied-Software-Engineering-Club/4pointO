import { describe, expect, it } from "vitest";
import { classInviteParams, inviteHref, inviteWhen, professorName, readInvite } from "./invite";

const course = { courseNumber: "CS 146", courseName: "Data Structures and Algorithms", professorName: "Elena Rivera", courseDays: "Mon Wed", courseStart: "10:00", courseEnd: "11:15" };

describe("class invite links", () => {
  it("carry the class, its name, the professor and when it meets", () => {
    expect(inviteHref(course)).toBe("/join?class=CS+146&name=Data+Structures+and+Algorithms&prof=Elena+Rivera&days=MW&time=1000-1115");
    expect(inviteHref({ ...course, courseDays: "TTh" })).toContain("days=TR");
    expect(inviteHref({ ...course, courseDays: "TuTh" })).toContain("days=TR");
  });

  it("leave out what isn't there, or doesn't make sense", () => {
    expect(inviteHref({ ...course, courseName: "CS 146", professorName: "", courseDays: "", courseStart: "", courseEnd: "" })).toBe("/join?class=CS+146");
    expect(inviteHref({ ...course, courseStart: "12:00", courseEnd: "11:00" })).not.toContain("time=");
    expect(inviteHref({ ...course, courseDays: "sometimes" })).not.toContain("days=");
  });

  it("read back as the same class", () => {
    const invite = readInvite(new URLSearchParams(inviteHref(course).split("?")[1]));
    expect(invite).toEqual({ code: "CS 146", title: "Data Structures and Algorithms", professor: "Elena Rivera", days: [0, 2], start: "10:00", end: "11:15" });
    expect(classInviteParams(invite!).toString()).toBe(inviteHref(course).split("?")[1]);
    expect(inviteWhen(invite!)).toBe("Mon, Wed · 10:00–11:15 AM");
    expect(inviteWhen({ ...invite!, start: "11:30", end: "12:45" })).toBe("Mon, Wed · 11:30 AM–12:45 PM");
  });

  it("keep the class when the times are off, and need a class", () => {
    expect(readInvite({ class: "cs146", days: "MW", time: "1200-1100" })).toEqual({ code: "CS 146", title: "", days: [], start: "", end: "" });
    expect(readInvite({ class: "math129a", days: "xyz" })).toEqual({ code: "MATH 129A", title: "", days: [], start: "", end: "" });
    expect(readInvite({ class: "" })).toBeNull();
    expect(readInvite({})).toBeNull();
    expect(readInvite({ class: ["stat95", "cs146"] })?.code).toBe("STAT 95");
  });

  it("say Prof. once", () => {
    expect(professorName("Prof. Elena Rivera")).toBe("Elena Rivera");
    expect(professorName("Dr Chen")).toBe("Chen");
    expect(professorName("Priya Natarajan")).toBe("Priya Natarajan");
  });
});
