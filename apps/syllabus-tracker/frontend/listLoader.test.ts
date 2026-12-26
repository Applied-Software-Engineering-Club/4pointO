import { describe, expect, it, vi } from "vitest";
import type { ListName, Loaded } from "../backend/lists";
import { createListLoader } from "./listLoader";

const everything: Loaded = { courses: { value: [] }, todos: { value: [] }, events: { value: [] }, canvas: { value: { connected: true, lastSyncedAt: null } } };
const setup = (answer: (names: ListName[]) => Promise<Loaded> = async () => everything) => {
  const load = vi.fn(answer);
  return { load, list: createListLoader(load) };
};

describe("loading lists together", () => {
  it("sends what's asked for in the same moment as one request, each list once", async () => {
    const { load, list } = setup();
    const later = Promise.resolve().then(() => Promise.all([list("courses"), list("events")]));
    const [todos, canvas] = await Promise.all([list("todos"), list("canvas"), list("courses"), list("todos"), later]);
    expect(load).toHaveBeenCalledTimes(1);
    expect([...load.mock.calls[0][0]].sort()).toEqual(["canvas", "courses", "events", "todos"]);
    expect(todos).toEqual([]);
    expect(canvas).toEqual({ connected: true, lastSyncedAt: null });
  });
  it("fetches again when asked again, even while the first is still on its way", async () => {
    const answers: ((loaded: Loaded) => void)[] = [];
    const { load, list } = setup(() => new Promise((resolve) => { answers.push(resolve); }));
    const first = list("todos");
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    const second = list("todos");
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    const item = { id: "1", title: "Lab", dueDate: null, courseId: null, completed: false, createdAt: "2026-10-19" };
    answers[1]({ todos: { value: [item] } });
    answers[0]({ todos: { value: [] } });
    expect(await first).toEqual([]);
    expect(await second).toEqual([item]);
  });
  it("fails only the list that failed, and all of them when the request does", async () => {
    const { list } = setup(async () => ({ ...everything, events: { failed: true } }));
    const [courses, events] = await Promise.allSettled([list("courses"), list("events")]);
    expect(courses.status).toBe("fulfilled");
    expect(events.status).toBe("rejected");
    let online = false;
    const broken = setup(async () => { if (!online) throw new Error("offline"); return everything; });
    const both = await Promise.allSettled([broken.list("courses"), broken.list("todos")]);
    expect(both.map((result) => result.status)).toEqual(["rejected", "rejected"]);
    online = true;
    await expect(broken.list("courses")).resolves.toEqual([]);
  });
});
