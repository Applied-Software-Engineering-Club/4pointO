import { describe, expect, it } from "vitest";
import type { TodoItem } from "@/apps/syllabus-tracker/backend/todo";
import { groupByWeek, type WeekGroup } from "./weeks";

const item = (id: string, dueDate: string) => ({ id, title: id, dueDate, completed: false, courseId: null }) as unknown as TodoItem;
const shape = (groups: WeekGroup<TodoItem>[]) => groups.map((group) => [group.label, group.items.map((entry) => entry.id)]);

describe("groupByWeek", () => {
  it("splits work into this week, next week, then the week it starts on, Monday first", () => {
    const items = [item("a", "2026-10-19"), item("b", "2026-10-25"), item("c", "2026-10-26"), item("d", "2026-11-02"), item("e", "2026-11-05")];
    expect(shape(groupByWeek(items, "2026-10-19"))).toEqual([
      ["This week", ["a", "b"]],
      ["Next week", ["c"]],
      ["Week of Nov 2", ["d", "e"]],
    ]);
  });

  it("treats Sunday as the end of the week", () => {
    expect(shape(groupByWeek([item("a", "2026-10-25"), item("b", "2026-10-26")], "2026-10-25"))).toEqual([
      ["This week", ["a"]],
      ["Next week", ["b"]],
    ]);
  });

  it("leaves out weeks with nothing due", () => {
    expect(shape(groupByWeek([item("a", "2026-11-16")], "2026-10-19"))).toEqual([["Week of Nov 16", ["a"]]]);
  });
});
