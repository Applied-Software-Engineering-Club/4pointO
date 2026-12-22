import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyChanges, barTime, createAssignmentStore, holdTime, type Assignment, type AssignmentSource } from "./store";

const lab: Assignment = { id: "1", title: "Lab 5", dueDate: "2026-10-23T17:00:00", courseId: "b", course: "CS 147", completed: false };
const quiz: Assignment = { id: "2", title: "Quiz", dueDate: null, courseId: null, course: "Assignment", completed: false };

function setup(overrides: Partial<AssignmentSource> = {}) {
  const calls: unknown[][] = [];
  const source: AssignmentSource = {
    addTodoItem: async (input) => { calls.push(["add", input]); return { id: "new", title: input.title, dueDate: input.dueDate ?? null, courseId: input.courseId ?? null, completed: false }; },
    updateTodoItem: async (id, input) => { calls.push(["update", id, input]); },
    deleteTodoItem: async (id) => { calls.push(["delete", id]); },
    ...overrides,
  };
  const store = createAssignmentStore();
  store.connect(source, "maya");
  const seen = () => applyChanges([lab, quiz], store.get().changes);
  return { store, calls, seen };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("the assignment store", () => {
  it("finishes one at once, saves it, and can undo", async () => {
    const { store, calls, seen } = setup();
    store.complete(lab, true);
    expect(seen()[0].completed).toBe(true);
    expect(store.get().bar).toMatchObject({ label: "Done", title: "Lab 5" });
    await settle();
    expect(calls).toEqual([["update", "1", { title: "Lab 5", dueDate: "2026-10-23", courseId: "b", completed: true }]]);

    store.undo();
    expect(seen()[0].completed).toBe(false);
    expect(store.get().bar).toBeNull();
    await settle();
    expect(calls[1]).toEqual(["update", "1", { title: "Lab 5", dueDate: "2026-10-23", courseId: "b", completed: false }]);
  });

  it("keeps a finished one in its place for a moment, unless motion is off", () => {
    const { store } = setup();
    store.complete(lab, true);
    expect(store.get().changes.settling).toEqual(["1"]);
    vi.advanceTimersByTime(holdTime);
    expect(store.get().changes.settling).toEqual([]);
    store.complete(quiz, true, { hold: false });
    expect(store.get().changes.settling).toEqual([]);
  });

  it("deletes for real only when the bar closes", async () => {
    const { store, calls, seen } = setup();
    store.remove(lab);
    expect(seen().map((item) => item.id)).toEqual(["2"]);
    await vi.advanceTimersByTimeAsync(barTime - 1);
    expect(calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toEqual([["delete", "1"]]);
    expect(store.get().bar).toBeNull();
    expect(seen().map((item) => item.id)).toEqual(["2"]);
  });

  it("brings a deleted one back, and then never deletes it", async () => {
    const { store, calls, seen } = setup();
    store.remove(lab);
    store.undo();
    expect(seen()).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(barTime * 2);
    expect(calls).toEqual([]);
  });

  it("finishes a waiting delete when something else happens or the page is left", async () => {
    const { store, calls } = setup();
    store.remove(lab);
    store.complete(quiz, true);
    await settle();
    expect(calls.map((call) => call[0])).toEqual(["delete", "update"]);
    store.remove(quiz);
    store.flush();
    await settle();
    expect(calls.at(-1)).toEqual(["delete", "2"]);
  });

  it("waits while the pointer is on the bar", async () => {
    const { store } = setup();
    store.complete(lab, true);
    await vi.advanceTimersByTimeAsync(barTime - 1000);
    store.hold();
    await vi.advanceTimersByTimeAsync(barTime * 3);
    expect(store.get().bar).not.toBeNull();
    store.release();
    await vi.advanceTimersByTimeAsync(barTime);
    expect(store.get().bar).toBeNull();
  });

  it("goes back and says so when a save fails", async () => {
    const { store, seen } = setup({ updateTodoItem: async () => { throw new Error("offline"); } });
    store.move(lab, "2026-10-20", "Moved to tomorrow");
    expect(seen()[0].dueDate).toBe("2026-10-20");
    await settle();
    expect(seen()[0].dueDate).toBe(lab.dueDate);
    expect(store.get().bar).toMatchObject({ label: "Couldn’t save", title: "Lab 5", failed: true });
  });

  it("shows a deleted one again when deleting fails", async () => {
    const { store, seen } = setup({ deleteTodoItem: async () => { throw new Error("offline"); } });
    store.remove(lab);
    await vi.advanceTimersByTimeAsync(barTime);
    expect(seen()).toHaveLength(2);
    expect(store.get().bar).toMatchObject({ label: "Couldn’t delete", failed: true });
  });

  it("saves one item's changes in order, however slow the first is", async () => {
    const order: boolean[] = [];
    let first = true;
    const { store } = setup({ updateTodoItem: async (_, input) => { const wait = first ? 500 : 0; first = false; await new Promise((done) => setTimeout(done, wait)); order.push(Boolean(input.completed)); } });
    store.complete(lab, true);
    store.undo();
    await vi.advanceTimersByTimeAsync(1000);
    expect(order).toEqual([true, false]);
  });

  it("edits only what changed: the same day keeps its time", async () => {
    const { store, calls, seen } = setup();
    store.edit(lab, { title: "Lab 5b", dueDate: "2026-10-23", courseId: "a", course: "CS 146" });
    expect(seen()[0]).toEqual({ ...lab, title: "Lab 5b", courseId: "a", course: "CS 146" });
    store.undo();
    expect(seen()[0]).toEqual(lab);
    await settle();
    calls.length = 0;
    store.edit(lab, { title: "Lab 5", dueDate: "2026-10-23", courseId: "b", course: "CS 147" });
    await settle();
    expect(calls).toEqual([]);
    expect(store.get().bar).toBeNull();
  });

  it("adds one, marks it as new, and can take it back", async () => {
    const { store, calls, seen } = setup();
    await store.add({ title: "Lab 6", dueDate: "2026-10-30", courseId: "b", course: "CS 147" });
    expect(seen()[2]).toEqual({ id: "new", title: "Lab 6", dueDate: "2026-10-30", courseId: "b", course: "CS 147", completed: false });
    expect(store.get().changes.fresh).toBe("new");
    expect(store.get().bar).toMatchObject({ label: "Added", title: "Lab 6" });
    store.undo();
    expect(seen()).toHaveLength(2);
    await settle();
    expect(calls.at(-1)).toEqual(["delete", "new"]);
  });

  it("lists an added one once, when the page has loaded it too", async () => {
    const { store } = setup();
    await store.add({ title: "Lab 6", dueDate: null, courseId: null, course: "" });
    const loaded = [{ ...lab, id: "new", title: "Lab 6" }];
    expect(applyChanges(loaded, store.get().changes)).toHaveLength(1);
  });

  it("keeps the time on the desktop when Courses, which has only days, makes the change", () => {
    const { store, seen } = setup();
    store.complete({ ...lab, dueDate: "2026-10-23" }, true);
    expect(seen()[0]).toEqual({ ...lab, completed: true });
    store.move({ ...lab, dueDate: "2026-10-23" }, "2026-10-20", "Moved to tomorrow");
    expect(seen()[0].dueDate).toBe("2026-10-20");
  });

  it("keeps changes made before the page has finished connecting, and saves them once it has", async () => {
    const calls: unknown[][] = [];
    const store = createAssignmentStore();
    store.complete(lab, true, { hold: false });
    const adding = store.add({ title: "Quiz 3", dueDate: null, courseId: null, course: "Assignment" });
    await settle();
    expect(applyChanges([lab], store.get().changes)[0].completed).toBe(true);
    expect(store.get().bar).toMatchObject({ label: "Done", failed: false });
    store.connect({
      addTodoItem: async (input) => { calls.push(["add", input.title]); return { id: "new", title: input.title, dueDate: null, courseId: null, completed: false }; },
      updateTodoItem: async (id) => { calls.push(["update", id]); },
      deleteTodoItem: async () => undefined,
    }, "maya");
    await adding;
    await settle();
    expect(calls).toContainEqual(["update", "1"]);
    expect(calls).toContainEqual(["add", "Quiz 3"]);
    expect(store.get().bar).toMatchObject({ label: "Added", failed: false });
  });
  it("puts an early change back when it can't be saved", async () => {
    const store = createAssignmentStore();
    store.complete(lab, true, { hold: false });
    store.connect({ addTodoItem: async () => { throw new Error(); }, updateTodoItem: async () => { throw new Error("offline"); }, deleteTodoItem: async () => undefined }, "maya");
    await settle();
    expect(applyChanges([lab], store.get().changes)[0].completed).toBe(false);
    expect(store.get().bar).toMatchObject({ label: "Couldn’t save", failed: true });
  });

  it("lets the window show why adding failed", async () => {
    const { store, seen } = setup({ addTodoItem: async () => { throw new Error("Couldn't save this assignment."); } });
    await expect(store.add({ title: "Lab 6", dueDate: null, courseId: null, course: "" })).rejects.toThrow("Couldn't save");
    expect(seen()).toHaveLength(2);
    expect(store.get().bar).toBeNull();
  });

  it("starts over for another account", async () => {
    const { store, calls, seen } = setup();
    store.complete(lab, true);
    await settle();
    store.connect({ addTodoItem: async () => lab, updateTodoItem: async () => {}, deleteTodoItem: async () => {} }, "sam");
    expect(seen()).toEqual([lab, quiz]);
    expect(store.get().bar).toBeNull();
    expect(calls).toHaveLength(1);
  });
});
