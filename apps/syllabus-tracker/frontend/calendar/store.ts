/**
 * The calendar's classes and events. Changes show at once, are saved one after another, go back if
 * saving fails, and are undone from the same bar as assignments. One per tab, so undoing still works
 * after the calendar is closed.
 */
import { assignmentStore } from "../../../../components/assignments/store";
import { courseDays, meetingDays, type MeetingTime } from "../../backend/courses/meetingTimes";
import type { UserCourse } from "../../backend/courses/userCourse";
import type { ScheduleEvent, ScheduleEventInput } from "../../backend/schedule/scheduleEvent";
import { classTimes } from "./week";

export type CalendarSource = {
  listUserCourses(): Promise<UserCourse[]>;
  setClassTimes(time: MeetingTime): Promise<void>;
  listScheduleEvents(): Promise<ScheduleEvent[]>;
  addScheduleEvent(input: ScheduleEventInput): Promise<ScheduleEvent>;
  updateScheduleEvent(event: ScheduleEvent): Promise<ScheduleEvent>;
  deleteScheduleEvent(id: string): Promise<void>;
};
type Offer = (label: string, title: string, actions?: { undo?: () => void; commit?: () => void }, failed?: boolean) => void;
export type CalendarState = {
  status: "loading" | "ready" | "error";
  courses: UserCourse[];
  events: ScheduleEvent[];
  /** Just added or dropped: it settles into place. */
  fresh: string | null;
};
export const initialState: CalendarState = { status: "loading", courses: [], events: [], fresh: null };
const freshTime = 600;

export function createCalendarStore(offer: Offer) {
  let state = initialState;
  let source: CalendarSource | null = null;
  let loads = 0;
  let queue: Promise<unknown> = Promise.resolve();
  /** Deleted here, whether or not the bar has closed and made it final. */
  const removed = new Set<string>();
  const newest = new Map<string, number>();
  const listeners = new Set<() => void>();

  function set(next: Partial<CalendarState>) { state = { ...state, ...next }; listeners.forEach((listener) => listener()); }
  /** Only the newest change to a thing puts it back when saving fails. */
  function save(id: string, job: (to: CalendarSource) => Promise<unknown>, failed: () => void) {
    const to = source!;
    const op = (newest.get(id) ?? 0) + 1;
    newest.set(id, op);
    queue = queue.then(() => job(to)).catch(() => { if (newest.get(id) === op) failed(); });
  }
  function settle(id: string) {
    set({ fresh: id });
    setTimeout(() => { if (state.fresh === id) set({ fresh: null }); }, freshTime);
  }
  const put = (event: ScheduleEvent) => set({ events: state.events.map((item) => (item.id === event.id ? event : item)) });
  const putCourse = (course: UserCourse) => set({ courses: state.courses.map((item) => (item.id === course.id ? course : item)) });
  function write(event: ScheduleEvent, back: ScheduleEvent) {
    put(event);
    save(event.id, (to) => to.updateScheduleEvent(event), () => { put(back); offer("Couldn’t save", event.title, {}, true); });
  }
  function hide(event: ScheduleEvent) {
    removed.add(event.id);
    set({ events: state.events.filter((item) => item.id !== event.id) });
  }
  function unhide(event: ScheduleEvent) {
    if (!removed.delete(event.id)) return;
    set({ events: [...state.events.filter((item) => item.id !== event.id), event] });
  }
  function erase(event: ScheduleEvent) {
    save(event.id, (to) => to.deleteScheduleEvent(event.id), () => { unhide(event); offer("Couldn’t delete", event.title, {}, true); });
  }
  function writeTimes(course: UserCourse, time: MeetingTime, back: UserCourse) {
    putCourse(course);
    save(course.id, (to) => to.setClassTimes(time), () => { putCourse(back); offer("Couldn’t save", course.courseNumber, {}, true); });
  }

  return {
    get: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** Starts fresh each time the calendar opens, once what was being saved is saved. */
    async load(next: CalendarSource) {
      source = next;
      const load = ++loads;
      set(initialState);
      try {
        await queue;
        const [courses, events] = await Promise.all([next.listUserCourses(), next.listScheduleEvents()]);
        if (load === loads) set({ status: "ready", courses, events: events.filter((event) => !removed.has(event.id)) });
      } catch { if (load === loads) set({ status: "error" }); }
    },
    /** Rejects when it can't be saved, so the window can stay open and say why. */
    async add(input: ScheduleEventInput) {
      if (!source) throw new Error("Couldn’t save this event.");
      const load = loads;
      const event = await source.addScheduleEvent(input);
      if (load === loads) { set({ events: [...state.events, event] }); settle(event.id); }
      offer("Added", event.title, { undo: () => { hide(event); erase(event); } });
    },
    change(event: ScheduleEvent, label = "Saved") {
      const back = state.events.find((item) => item.id === event.id);
      if (!back || (["title", "day", "start", "end", "color"] as const).every((field) => back[field] === event[field])) return;
      write(event, back);
      settle(event.id);
      offer(label, event.title, { undo: () => write(back, event) });
    },
    /** Goes now, and for good when the bar closes. */
    remove(event: ScheduleEvent) {
      hide(event);
      offer("Deleted", event.title, { undo: () => unhide(event), commit: () => erase(event) });
    },
    setTimes(course: UserCourse, time: Omit<MeetingTime, "id">) {
      const next = { ...course, courseDays: meetingDays(time.days), courseStart: time.start, courseEnd: time.end };
      const had = classTimes(course);
      if (had && meetingDays(had.days) === next.courseDays && course.courseStart === next.courseStart && course.courseEnd === next.courseEnd) return;
      writeTimes(next, { id: course.id, ...time }, course);
      // Times that were missing, or that this can't write back, have nothing to undo to.
      const days = courseDays(course.courseDays);
      offer("Saved", course.courseNumber, had && !days.includes(6)
        ? { undo: () => writeTimes(course, { id: course.id, days, start: course.courseStart, end: course.courseEnd }, next) } : {});
    },
  };
}

export const calendarStore = createCalendarStore((...args) => assignmentStore.offer(...args));
