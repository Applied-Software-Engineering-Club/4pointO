import type { CanvasStatus } from "./canvas/actions";
import type { UserCourse } from "./courses/userCourse";
import type { ScheduleEvent } from "./schedule/scheduleEvent";
import type { TodoItem } from "./todo/todoItem";

/** What Courses and the Calendar read when they open. */
export type Lists = { courses: UserCourse[]; todos: TodoItem[]; events: ScheduleEvent[]; canvas: CanvasStatus };
export type ListName = keyof Lists;
export type Loaded = { [Name in ListName]?: { value: Lists[Name]; failed?: undefined } | { failed: true } };
