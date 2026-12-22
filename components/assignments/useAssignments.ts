"use client";
import { useSyncExternalStore } from "react";
import { celebrate, prefersReducedMotion } from "../os/motion";
import { tomorrow } from "./quickAdd";
import { assignmentStore, dayOf, initialState, type Assignment } from "./store";

export function useAssignmentState() {
  return useSyncExternalStore(assignmentStore.subscribe, assignmentStore.get, () => initialState);
}

/** Ticks one off (or back on). `last` is the last thing on the list, which deserves a bigger moment. */
export function tick(item: Assignment, done: boolean, origin?: Element, last = false) {
  if (done && origin) celebrate(origin, last ? { pieces: 42, spread: 1.7 } : {});
  assignmentStore.complete(item, done, { hold: !prefersReducedMotion() });
}

export function moveToTomorrow(item: Assignment, today: string) {
  const day = tomorrow(today);
  if (dayOf(item.dueDate) === day) assignmentStore.say("Already due tomorrow", item.title);
  else assignmentStore.move(item, day, "Moved to tomorrow");
}
