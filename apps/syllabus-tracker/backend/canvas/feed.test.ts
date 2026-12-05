import { afterEach, describe, expect, it, vi } from "vitest";
import { canvasCourseName, canvasCourses, canvasFeedUrl, canvasImportRows, fetchCanvasFeed, parseCanvasFeed } from "./feed";

const feed = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Instructure//Canvas//EN",
  "BEGIN:VEVENT",
  "UID:event-assignment-1001",
  "DTSTART:20261206T075900Z",
  "SUMMARY:Lab 4: Heaps [CS 146 (Section 02) Fall 2026]",
  "URL:https://sjsu.instructure.com/courses/1/assignments/1001",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:event-assignment-1002",
  "DTSTART;VALUE=DATE:20261210",
  "SUMMARY:Reading response\\, week 12 [ENGL 1B-05]",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:event-assignment-1003",
  "DTSTART;TZID=America/Los_Angeles:20261211T235900",
  "SUMMARY:A very long project title that Canvas folds onto a se",
  " cond line [MATH 42]",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:event-calendar-event-77",
  "DTSTART:20261208T170000Z",
  "SUMMARY:Office hours [CS 146]",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:event-assignment-1004",
  "DTSTART:20261001T065900Z",
  "SUMMARY:Old quiz [CS 146]",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("canvasFeedUrl", () => {
  it("accepts a Canvas calendar feed link, from https or webcal", () => {
    expect(canvasFeedUrl(" https://sjsu.instructure.com/feeds/calendars/user_AbC123xyz.ics ")).toBe("https://sjsu.instructure.com/feeds/calendars/user_AbC123xyz.ics");
    expect(canvasFeedUrl("webcal://sjsu.instructure.com/feeds/calendars/user_AbC123xyz.ics")).toBe("https://sjsu.instructure.com/feeds/calendars/user_AbC123xyz.ics");
  });

  it("refuses anything that isn't a Canvas feed", () => {
    for (const link of [
      "",
      "not a link",
      "http://sjsu.instructure.com/feeds/calendars/user_abc.ics",
      "https://evil.example.com/feeds/calendars/user_abc.ics",
      "https://sjsu.instructure.com.evil.com/feeds/calendars/user_abc.ics",
      "https://sjsu.instructure.com/courses/1/assignments",
      "https://user:pass@sjsu.instructure.com/feeds/calendars/user_abc.ics",
      "https://sjsu.instructure.com:8443/feeds/calendars/user_abc.ics",
      "https://localhost/feeds/calendars/user_abc.ics",
    ]) expect(() => canvasFeedUrl(link), link).toThrow();
  });
});

describe("parseCanvasFeed", () => {
  const items = parseCanvasFeed(feed);

  it("keeps assignments and skips calendar events", () => {
    expect(items.map((item) => item.uid)).toEqual(["event-assignment-1001", "event-assignment-1002", "event-assignment-1003", "event-assignment-1004"]);
  });

  it("reads due dates as Pacific calendar days", () => {
    // 11:59 PM Pacific on Dec 5 is 07:59 UTC on Dec 6.
    expect(items[0].dueDate).toBe("2026-12-05");
    expect(items[1].dueDate).toBe("2026-12-10");
    expect(items[2].dueDate).toBe("2026-12-11");
  });

  it("splits the course out of the title, unescaping and unfolding lines", () => {
    expect(items[0]).toMatchObject({ title: "Lab 4: Heaps", course: "CS 146 (Section 02) Fall 2026" });
    expect(items[1]).toMatchObject({ title: "Reading response, week 12", course: "ENGL 1B-05" });
    expect(items[2]).toMatchObject({ title: "A very long project title that Canvas folds onto a second line", course: "MATH 42" });
  });
});

describe("canvasImportRows", () => {
  const courses = [{ id: "c-146", courseNumber: "CS 146" }, { id: "c-14", courseNumber: "CS 14" }, { id: "c-1b", courseNumber: "ENGL1B" }];
  const rows = canvasImportRows(parseCanvasFeed(feed), courses, "2026-12-04");

  it("matches each assignment to the student's course", () => {
    expect(rows.find((row) => row.canvas_uid === "event-assignment-1001")).toMatchObject({ title: "Lab 4: Heaps", course_id: "c-146", due_date: "2026-12-05" });
    expect(rows.find((row) => row.canvas_uid === "event-assignment-1002")?.course_id).toBe("c-1b");
  });

  it("keeps the course name in the title when there's no matching course", () => {
    expect(rows.find((row) => row.canvas_uid === "event-assignment-1003")).toMatchObject({ title: "A very long project title that Canvas folds onto a second line · MATH 42", course_id: null });
  });

  it("leaves out assignments that were due more than two weeks ago", () => {
    expect(rows.map((row) => row.canvas_uid)).not.toContain("event-assignment-1004");
  });
});

describe("canvasCourses", () => {
  it("lists this semester's courses once each, with how many assignments they have", () => {
    expect(canvasCourses(parseCanvasFeed(feed), "2026-12-04")).toEqual([
      { code: "CS 146", title: "", assignments: 1, numbered: true },
      { code: "ENGL 1B", title: "", assignments: 1, numbered: true },
      { code: "MATH 42", title: "", assignments: 1, numbered: true },
    ]);
  });

  it("leaves out courses whose work all ended weeks ago", () => {
    const old = parseCanvasFeed(feed).map((item) => ({ ...item, course: item.uid === "event-assignment-1004" ? "HIST 15A Spring 2026" : item.course }));
    expect(canvasCourses(old, "2026-12-04").map((course) => course.code)).not.toContain("HIST 15A");
  });

  it("reads the course code and name out of what Canvas calls a course", () => {
    expect(canvasCourseName("CS 146 (Section 02) Fall 2026")).toEqual({ code: "CS 146", title: "", numbered: true });
    expect(canvasCourseName("CMPE-131-03 Software Engineering I")).toEqual({ code: "CMPE 131", title: "Software Engineering I", numbered: true });
    expect(canvasCourseName("MATH 129A Sec 01 - Linear Algebra")).toEqual({ code: "MATH 129A", title: "Linear Algebra", numbered: true });
    expect(canvasCourseName("ENGL 1B-05")).toEqual({ code: "ENGL 1B", title: "", numbered: true });
    expect(canvasCourseName("Fall 2026 SJSU Library Orientation")).toEqual({ code: "SJSU Library", title: "SJSU Library Orientation", numbered: false });
  });
});

describe("fetchCanvasFeed", () => {
  afterEach(() => vi.unstubAllGlobals());
  const link = "https://sjsu.instructure.com/feeds/calendars/user_abc.ics";

  it("returns the calendar and never follows redirects", async () => {
    const fetchMock = vi.fn(async () => new Response(feed, { headers: { "content-type": "text/calendar; charset=utf-8" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchCanvasFeed(link)).resolves.toContain("BEGIN:VCALENDAR");
    expect(fetchMock).toHaveBeenCalledWith(link, expect.objectContaining({ redirect: "error" }));
  });

  it("explains a link Canvas doesn't recognize", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Bad request", { status: 400 })));
    await expect(fetchCanvasFeed(link)).rejects.toThrow(/Canvas didn't recognize/);
  });

  it("refuses a page that isn't a calendar", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Log in</html>", { headers: { "content-type": "text/html" } })));
    await expect(fetchCanvasFeed(link)).rejects.toThrow();
  });
});
