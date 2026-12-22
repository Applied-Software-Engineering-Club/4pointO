import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAssignmentStore } from "../../../../components/assignments/store";
import type { UserCourse } from "../../backend/courses/userCourse";
import type { ScheduleEvent } from "../../backend/schedule/scheduleEvent";
import { createCalendarStore, type CalendarSource } from "./store";

const climbing: ScheduleEvent = { id: "e1", title: "Climbing", day: 1, start: 1080, end: 1140, color: "#6d28d9" };
const review: ScheduleEvent = { id: "e2", title: "Review", day: 5, start: 900, end: 960, color: "#047857" };
const course = { id: "c1", courseNumber: "CS 146", courseName: "Data structures", courseDays: "Mon", courseStart: "10:00", courseEnd: "11:15" } as UserCourse;

async function setup(overrides: Partial<CalendarSource> = {}, courses = [course]) {
  const calls: unknown[][] = [];
  const source: CalendarSource = {
    listUserCourses: async () => courses,
    listScheduleEvents: async () => [climbing, review],
    setClassTimes: async (time) => { calls.push(["times", time]); },
    addScheduleEvent: async (input) => { calls.push(["add", input]); return { id: "new", ...input }; },
    updateScheduleEvent: async (event) => { calls.push(["update", event]); return event; },
    deleteScheduleEvent: async (id) => { calls.push(["delete", id]); },
    ...overrides,
  };
  const bar = createAssignmentStore();
  const store = createCalendarStore(bar.offer);
  await store.load(source);
  return { store, bar, calls, source, titles: () => store.get().events.map((event) => event.title).sort() };
}
const settle = () => vi.advanceTimersByTimeAsync(0);
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("the calendar store", () => {
  it("moves an event at once, saves it, and can undo", async () => {
    const { store, bar, calls } = await setup();
    const moved = { ...climbing, day: 3 };
    store.change(moved, "Moved");
    expect(store.get().events[0]).toEqual(moved);
    expect(bar.get().bar).toMatchObject({ label: "Moved", title: "Climbing", canUndo: true });
    bar.undo();
    expect(store.get().events[0]).toEqual(climbing);
    await settle();
    expect(calls).toEqual([["update", moved], ["update", climbing]]);
  });
  it("does nothing when nothing changed", async () => {
    const { store, bar, calls } = await setup();
    store.change({ ...climbing });
    store.setTimes(course, { days: [0], start: "10:00", end: "11:15" });
    await settle();
    expect(calls).toEqual([]);
    expect(bar.get().bar).toBeNull();
  });
  it("puts an event back and says so when saving fails", async () => {
    const { store, bar } = await setup({ updateScheduleEvent: async () => { throw new Error("offline"); } });
    store.change({ ...climbing, day: 3 });
    await settle();
    expect(store.get().events[0]).toEqual(climbing);
    expect(bar.get().bar).toMatchObject({ label: "Couldn’t save", canUndo: false, failed: true });
  });
  it("deletes for good only when the bar closes, and not if undone", async () => {
    const { store, bar, calls, titles } = await setup();
    store.remove(climbing);
    expect(titles()).toEqual(["Review"]);
    bar.undo();
    expect(titles()).toEqual(["Climbing", "Review"]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toEqual([]);

    store.remove(climbing);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toEqual([["delete", "e1"]]);
  });
  it("keeps a deleted event away when the calendar is opened again before the bar closes, and undo still works", async () => {
    const { store, bar, source, titles } = await setup();
    store.remove(climbing);
    await store.load(source);
    expect(titles()).toEqual(["Review"]);
    bar.undo();
    expect(titles()).toEqual(["Climbing", "Review"]);
  });
  it("adds one, and undoing removes it", async () => {
    const { store, bar, calls, titles } = await setup();
    await store.add({ title: "Gym", day: 2, start: 600, end: 660, color: "#0f766e" });
    expect(titles()).toEqual(["Climbing", "Gym", "Review"]);
    expect(store.get().fresh).toBe("new");
    bar.undo();
    await settle();
    expect(titles()).toEqual(["Climbing", "Review"]);
    expect(calls[1]).toEqual(["delete", "new"]);
  });
  it("changes when a class meets, and can undo", async () => {
    const { store, bar, calls } = await setup();
    store.setTimes(course, { days: [1, 3], start: "09:00", end: "10:15" });
    expect(store.get().courses[0]).toMatchObject({ courseDays: "Tue Thu", courseStart: "09:00", courseEnd: "10:15" });
    bar.undo();
    expect(store.get().courses[0]).toEqual(course);
    await settle();
    expect(calls).toEqual([["times", { id: "c1", days: [1, 3], start: "09:00", end: "10:15" }], ["times", { id: "c1", days: [0], start: "10:00", end: "11:15" }]]);
  });
  it("offers no undo for times that weren't there, or that can't be written back", async () => {
    const online = { ...course, courseDays: "", courseStart: "", courseEnd: "" };
    const sunday = { ...course, id: "c2", courseDays: "Sun" };
    const { store, bar } = await setup({}, [online, sunday]);
    for (const item of [online, sunday]) {
      store.setTimes(item, { days: [0], start: "10:00", end: "11:15" });
      expect(bar.get().bar).toMatchObject({ label: "Saved", canUndo: false });
    }
  });
  it("says when it can't load", async () => {
    const { store } = await setup({ listUserCourses: async () => { throw new Error("offline"); } });
    expect(store.get().status).toBe("error");
  });
});
