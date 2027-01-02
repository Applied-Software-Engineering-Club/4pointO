"use client";
/**
 * Where Courses, the Calendar and the grade calculator read and save. A signed-in student uses the
 * database. A visitor (and the local demo) gets the sample student, kept in this browser: ticking
 * an assignment here ticks it on the desktop too, and anything added shows up there as well.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { addUserCourse } from "@/apps/syllabus-tracker/backend/courses/addUserCourse";
import { deleteUserCourse } from "@/apps/syllabus-tracker/backend/courses/deleteUserCourse";
import { updateCourseProgress } from "@/apps/syllabus-tracker/backend/courses/updateCourseProgress";
import type { CourseProgress, UserCourse, UserCourseDraft } from "@/apps/syllabus-tracker/backend/courses/userCourse";
import { meetingDays, type MeetingTime } from "@/apps/syllabus-tracker/backend/courses/meetingTimes";
import { setClassTimes } from "@/apps/syllabus-tracker/backend/courses/setClassTimes";
import { addScheduleEvent } from "@/apps/syllabus-tracker/backend/schedule/addScheduleEvent";
import { deleteScheduleEvent } from "@/apps/syllabus-tracker/backend/schedule/deleteScheduleEvent";
import type { ScheduleEvent, ScheduleEventInput } from "@/apps/syllabus-tracker/backend/schedule/scheduleEvent";
import { updateScheduleEvent } from "@/apps/syllabus-tracker/backend/schedule/updateScheduleEvent";
import { addTodoItem, deleteTodoItem, updateTodoItem, type TodoItem, type TodoItemInput } from "@/apps/syllabus-tracker/backend/todo";
import type { DashboardAssignment } from "@/components/dashboard/model";
import { importedKey } from "@/components/os/SyllabusDrop";
import { isSampleClass, sampleCourses, sampleEvents, sampleTodos } from "@/utils/demo/student";
import { loadLists } from "@/apps/syllabus-tracker/backend/loadLists";
import { createListLoader } from "./listLoader";

export type CoursesSource = {
  sample: boolean;
  /** The sample's day; a student's is the real one. */
  today?: string;
  listUserCourses(): Promise<UserCourse[]>;
  addUserCourse(input: UserCourseDraft): Promise<UserCourse>;
  deleteUserCourse(id: string): Promise<void>;
  updateCourseProgress(id: string, progress: CourseProgress): Promise<UserCourse>;
  listTodoItems(): Promise<TodoItem[]>;
  addTodoItem(input: TodoItemInput): Promise<TodoItem>;
  updateTodoItem(id: string, input: TodoItemInput): Promise<TodoItem>;
  deleteTodoItem(id: string): Promise<void>;
  setClassTimes(time: MeetingTime): Promise<void>;
  listScheduleEvents(): Promise<ScheduleEvent[]>;
  addScheduleEvent(input: ScheduleEventInput): Promise<ScheduleEvent>;
  updateScheduleEvent(event: ScheduleEvent): Promise<ScheduleEvent>;
  deleteScheduleEvent(id: string): Promise<void>;
};

/** The student's own lists, from the database. */
export const loadList = createListLoader(loadLists);

export const liveSource: CoursesSource = {
  sample: false,
  listUserCourses: () => loadList("courses"), addUserCourse, deleteUserCourse, updateCourseProgress,
  listTodoItems: () => loadList("todos"), addTodoItem, updateTodoItem, deleteTodoItem,
  async setClassTimes(time) {
    const result = await setClassTimes([time]);
    if (!result.ok || !result.saved) throw new Error("Couldn’t save these times.");
  },
  listScheduleEvents: () => loadList("events"), addScheduleEvent, updateScheduleEvent, deleteScheduleEvent,
};

type Edit = { title: string; dueDate: string | null; courseId: string | null };
type Store = { day: string; courses: UserCourse[]; events: ScheduleEvent[]; added: TodoItem[]; removed: string[]; edits: Record<string, Edit> };

function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Kept for this visit only. */ }
  // The desktop's preferences listen for this, so a change here shows there straight away.
  window.dispatchEvent(new Event("workspace-preference"));
}
const newId = () => `sample-${crypto.randomUUID()}`;
/** In the local demo, dates from a dropped syllabus are kept here only, beside the ones added by hand. */
const fromSyllabus = (id: string) => id.startsWith("imported-");

/** The sample student in this browser. `namespace` is the desktop's (4pointo.sample.v1 or 4pointo.demo.v1). */
export function sampleSource(namespace: string, today: string): CoursesSource {
  const storeKey = `${namespace}.tools`;
  const completedKey = `${namespace}.completed`;
  // Classes and events turn with the week, so a new day starts them over from the sample.
  const load = (): Store => {
    const stored = read<Store | null>(storeKey, null);
    // Classes used to be stored as events too; now they come from the class list.
    if (stored?.day === today) return { ...stored, events: stored.events.filter((event) => !isSampleClass(event.id)) };
    return { day: today, courses: sampleCourses(today), events: sampleEvents(today), added: stored?.added ?? [], removed: stored?.removed ?? [], edits: stored?.edits ?? {} };
  };
  const save = (store: Store) => write(storeKey, store);
  const base = () => sampleTodos(today);
  // The desktop keeps ticks as a list of ids whose done-ness is flipped from the sample's own.
  const flipped = () => read<string[]>(completedKey, []);
  function setDone(item: TodoItem, original: boolean, done: boolean) {
    const ids = flipped().filter((id) => id !== item.id);
    write(completedKey, done !== original ? [...ids, item.id] : ids);
  }
  function syncDesktop(store: Store) {
    const courses = store.courses;
    write(importedKey(namespace), [...syllabusItems(), ...store.added.map((item): DashboardAssignment => ({
      id: item.id, title: item.title, dueDate: item.dueDate, courseId: item.courseId, completed: false,
      course: courses.find((course) => course.id === item.courseId)?.courseNumber ?? "Assignment",
    }))]);
  }
  const syllabusItems = () => read<DashboardAssignment[]>(importedKey(namespace), []).filter((item) => fromSyllabus(item.id));
  function changeSyllabusItems(change: (items: DashboardAssignment[]) => DashboardAssignment[]) {
    const kept = read<DashboardAssignment[]>(importedKey(namespace), []);
    write(importedKey(namespace), [...change(kept.filter((item) => fromSyllabus(item.id))), ...kept.filter((item) => !fromSyllabus(item.id))]);
  }
  function todos(): TodoItem[] {
    const store = load();
    const ticks = new Set(flipped());
    return [...base().filter((item) => !store.removed.includes(item.id)).map((item) => ({ ...item, ...store.edits[item.id] })), ...store.added, ...syllabusItems().map((item): TodoItem => ({
      id: item.id, title: item.title, dueDate: item.dueDate?.slice(0, 10) ?? null, completed: false, createdAt: store.day,
      courseId: item.courseId ?? store.courses.find((course) => course.courseNumber === item.course)?.id ?? null,
    }))]
      .map((item) => ({ ...item, completed: ticks.has(item.id) ? !item.completed : item.completed }));
  }
  const after = <T,>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 120));

  return {
    sample: true,
    today,
    listUserCourses: () => after(load().courses),
    async addUserCourse(input) {
      const store = load();
      const course: UserCourse = { id: newId(), ...input };
      save({ ...store, courses: [...store.courses, course] });
      return after(course);
    },
    async deleteUserCourse(id) {
      const store = load();
      save({ ...store, courses: store.courses.filter((course) => course.id !== id) });
      await after(null);
    },
    async updateCourseProgress(id, progress) {
      const store = load();
      const courses = store.courses.map((course) => (course.id === id ? { ...course, ...progress } : course));
      save({ ...store, courses });
      return after(courses.find((course) => course.id === id)!);
    },
    listTodoItems: () => after(todos()),
    async addTodoItem(input) {
      const store = load();
      const item: TodoItem = { id: newId(), title: input.title.trim(), dueDate: input.dueDate ?? null, courseId: input.courseId ?? null, completed: false, createdAt: new Date().toISOString() };
      const next = { ...store, added: [...store.added, item] };
      save(next);
      syncDesktop(next);
      if (input.completed) setDone(item, false, true);
      return after({ ...item, completed: Boolean(input.completed) });
    },
    async updateTodoItem(id, input) {
      const store = load();
      if (fromSyllabus(id)) {
        const item = todos().find((entry) => entry.id === id);
        if (!item) throw new Error("Couldn't save this assignment.");
        const edit: Edit = { title: input.title.trim(), dueDate: input.dueDate ?? null, courseId: input.courseId ?? null };
        changeSyllabusItems((items) => items.map((entry) => (entry.id === id ? {
          ...entry, ...edit, dueDate: edit.dueDate === item.dueDate ? entry.dueDate : edit.dueDate,
          course: edit.courseId === item.courseId ? entry.course : store.courses.find((course) => course.id === edit.courseId)?.courseNumber ?? "Assignment",
        } : entry)));
        setDone(item, false, Boolean(input.completed));
        return after({ ...item, ...edit, completed: Boolean(input.completed) });
      }
      const original = base().find((item) => item.id === id) ?? store.added.find((item) => item.id === id);
      if (!original) throw new Error("Couldn't save this assignment.");
      const edit: Edit = { title: input.title.trim(), dueDate: input.dueDate ?? null, courseId: input.courseId ?? null };
      const next = store.added.some((item) => item.id === id)
        ? { ...store, added: store.added.map((item) => (item.id === id ? { ...item, ...edit } : item)) }
        : { ...store, edits: { ...store.edits, [id]: edit } };
      // Ticking one, or putting it back as it was, isn't a change to keep: the sample's own dates move with the day.
      if (edit.title === original.title && edit.dueDate === original.dueDate && edit.courseId === original.courseId) delete next.edits[id];
      save(next);
      syncDesktop(next);
      setDone(original, original.completed, Boolean(input.completed));
      return after({ ...original, ...edit, completed: Boolean(input.completed) });
    },
    async deleteTodoItem(id) {
      const store = load();
      if (fromSyllabus(id)) { changeSyllabusItems((items) => items.filter((item) => item.id !== id)); return void await after(null); }
      const next = store.added.some((item) => item.id === id)
        ? { ...store, added: store.added.filter((item) => item.id !== id) }
        : { ...store, removed: [...store.removed, id] };
      save(next);
      syncDesktop(next);
      await after(null);
    },
    async setClassTimes(time) {
      const store = load();
      save({ ...store, courses: store.courses.map((course) => (course.id === time.id ? { ...course, courseDays: meetingDays(time.days), courseStart: time.start, courseEnd: time.end } : course)) });
      await after(null);
    },
    listScheduleEvents: () => after(load().events),
    async addScheduleEvent(input) {
      const store = load();
      const event = { id: newId(), ...input };
      save({ ...store, events: [...store.events, event] });
      return after(event);
    },
    async updateScheduleEvent(event) {
      const store = load();
      save({ ...store, events: store.events.map((item) => (item.id === event.id ? event : item)) });
      return after(event);
    },
    async deleteScheduleEvent(id) {
      const store = load();
      save({ ...store, events: store.events.filter((item) => item.id !== id) });
      await after(null);
    },
  };
}

const SourceContext = createContext<CoursesSource>(liveSource);
export const useCoursesSource = () => useContext(SourceContext);

/** Gives the tools inside the sample student. `today` is the desktop's day, so dates line up. */
export function SampleCourses({ namespace, today, children }: { namespace: string; today: string; children: ReactNode }) {
  const source = useMemo(() => sampleSource(namespace, today), [namespace, today]);
  return <SourceContext.Provider value={source}>{children}</SourceContext.Provider>;
}
