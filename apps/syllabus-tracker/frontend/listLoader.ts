import type { ListName, Lists, Loaded } from "../backend/lists";

/**
 * Lists asked for in the same moment, by any part of the page, go out as one request, and one asked
 * for twice is fetched once. Asking again later always fetches again, so nothing here goes stale.
 */
export function createListLoader(load: (names: ListName[]) => Promise<Loaded>) {
  let next: { names: Set<ListName>; answer: Promise<Loaded> } | null = null;

  return async function list<Name extends ListName>(name: Name): Promise<Lists[Name]> {
    if (!next) {
      const names = new Set<ListName>();
      // A timer rather than a microtask: the calendar first waits for what it was saving.
      next = { names, answer: new Promise<void>((resolve) => { setTimeout(resolve); }).then(() => { next = null; return load([...names]); }) };
    }
    next.names.add(name);
    const result = (await next.answer)[name];
    if (!result || result.failed) throw new Error("Couldn’t load this list.");
    return result.value;
  };
}
