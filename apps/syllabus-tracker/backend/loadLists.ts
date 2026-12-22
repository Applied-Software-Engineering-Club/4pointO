"use server";

import { getCanvasStatus } from "./canvas/actions";
import { listUserCourses } from "./courses/listUserCourses";
import type { ListName, Loaded } from "./lists";
import { listScheduleEvents } from "./schedule/listScheduleEvents";
import { listTodoItems } from "./todo/listTodoItems";

/**
 * Several lists in one request. The browser sends server actions one after another, so asking for
 * each list on its own makes them queue; here they load side by side. One failing leaves the rest.
 */
export async function loadLists(names: ListName[]): Promise<Loaded> {
  const wanted = new Set(Array.isArray(names) ? names : []);
  const read = async <T>(name: ListName, list: () => Promise<T>) => {
    if (!wanted.has(name)) return undefined;
    try { return { value: await list() }; } catch { return { failed: true as const }; }
  };
  const [courses, todos, events, canvas] = await Promise.all([
    read("courses", listUserCourses), read("todos", listTodoItems), read("events", listScheduleEvents), read("canvas", getCanvasStatus),
  ]);
  return { courses, todos, events, canvas };
}
