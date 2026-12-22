/**
 * Every change to an assignment goes through here: saving it, the bar that undoes it, and what both
 * the desktop and Courses draw until the server's copy catches up. There is one store per tab, so
 * the two can be on screen together and never disagree.
 */
export type Assignment = {
  id: string;
  title: string;
  /** A day, or in the sample a day and time. */
  dueDate: string | null;
  courseId: string | null;
  /** The class's code, as lists show it. */
  course: string;
  completed: boolean;
};
export type AssignmentFields = Pick<Assignment, "title" | "dueDate" | "courseId" | "course">;
type SaveInput = { title: string; dueDate?: string | null; courseId?: string | null; completed?: boolean };
/** Where changes are kept: the database, or the sample student in this browser. */
export type AssignmentSource = {
  addTodoItem(input: SaveInput): Promise<{ id: string; title: string; dueDate: string | null; courseId: string | null; completed: boolean }>;
  updateTodoItem(id: string, input: SaveInput): Promise<unknown>;
  deleteTodoItem(id: string): Promise<unknown>;
};
export type Changes = {
  patches: Record<string, Omit<Assignment, "id">>;
  added: Assignment[];
  removed: string[];
  /** Just ticked (or unticked): shown changed, but kept in place for a moment. */
  settling: string[];
  /** Just added: its row glows. */
  fresh: string | null;
  /** Counts what the student has done here. At 0 lists don't animate, so nothing moves while loading. */
  version: number;
};
export type Bar = { id: number; label: string; title: string; canUndo: boolean; failed: boolean };
export type AssignmentState = {
  changes: Changes;
  bar: Bar | null;
  /** The open window: adding (`item` is null) or editing. */
  sheet: { item: Assignment | null } | null;
};

/** How long a ticked row stays put, how long the bar stays up, and how long a new row is new. */
export const holdTime = 700;
export const barTime = 6000;
const freshTime = 2400;

const noChanges: Changes = { patches: {}, added: [], removed: [], settling: [], fresh: null, version: 0 };
export const initialState: AssignmentState = { changes: noChanges, bar: null, sheet: null };
export const dayOf = (dueDate: string | null) => dueDate?.slice(0, 10) ?? null;

/** What's loaded, with this visit's changes on top. */
export function applyChanges(items: Assignment[], { patches, added, removed }: Changes): Assignment[] {
  const loaded = new Set(items.map((item) => item.id));
  return [...items, ...added.filter((item) => !loaded.has(item.id))]
    .filter((item) => !removed.includes(item.id))
    .map((item) => {
      const patch = patches[item.id];
      // Courses keeps only the day; when that's unchanged, the time still holds.
      return patch ? { ...item, ...patch, dueDate: patch.dueDate === dayOf(item.dueDate) ? item.dueDate : patch.dueDate } : item;
    });
}
/** Where each one still sits: a ticked row waits its moment among the unfinished. */
export function placed<T extends { id: string; completed: boolean }>(items: T[], { settling }: Changes): T[] {
  return settling.length ? items.map((item) => (settling.includes(item.id) ? { ...item, completed: !item.completed } : item)) : items;
}

export function createAssignmentStore() {
  let state = initialState;
  let source: AssignmentSource | null = null;
  let owner: string | null = null;
  /** A list can be tapped a moment before the page has said where changes go. Those changes wait for it. */
  let connected = () => {};
  const ready = new Promise<void>((resolve) => { connected = resolve; });
  let barId = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { undo?: () => void; commit?: () => void } = {};
  const listeners = new Set<() => void>();
  const settles = new Map<string, ReturnType<typeof setTimeout>>();
  const tails = new Map<string, { op: number; done: Promise<void> }>();

  function set(next: Partial<AssignmentState>) { state = { ...state, ...next }; listeners.forEach((listener) => listener()); }
  function change(next: Partial<Changes>) { set({ changes: { ...state.changes, version: state.changes.version + 1, ...next } }); }

  function startTimer() { clearTimeout(timer); timer = setTimeout(close, barTime); }
  /** Puts the bar away, and does for good what was waiting on it. */
  function close() {
    clearTimeout(timer);
    const { commit } = pending;
    pending = {};
    if (state.bar) set({ bar: null });
    commit?.();
  }
  function show(label: string, title: string, actions: typeof pending = {}, failed = false) {
    close();
    pending = actions;
    set({ bar: { id: ++barId, label, title, canUndo: Boolean(actions.undo), failed } });
    startTimer();
  }

  /** One item's saves go in order; only the newest one failing puts things back. */
  function save(id: string, job: (to: AssignmentSource) => Promise<unknown>, failed: () => void) {
    let to = source;
    let forOwner = owner;
    const last = tails.get(id);
    const op = (last?.op ?? 0) + 1;
    const done = (last?.done ?? Promise.resolve()).then(async () => {
      if (!to) { await ready; to = source!; forOwner = owner; }
      await job(to);
    }).catch(() => { if (owner === forOwner && tails.get(id)?.op === op) failed(); });
    tails.set(id, { op, done });
  }
  function put({ id, ...fields }: Assignment) { change({ patches: { ...state.changes.patches, [id]: fields } }); }
  function write(item: Assignment, back: Assignment) {
    put(item);
    save(item.id, (to) => to.updateTodoItem(item.id, { title: item.title, dueDate: dayOf(item.dueDate), courseId: item.courseId, completed: item.completed }),
      () => { unsettle(item.id); put(back); show("Couldn’t save", item.title, {}, true); });
  }
  function unsettle(id: string) {
    clearTimeout(settles.get(id));
    settles.delete(id);
    if (state.changes.settling.includes(id)) change({ settling: state.changes.settling.filter((item) => item !== id) });
  }
  function hide(id: string) { change({ removed: [...state.changes.removed.filter((item) => item !== id), id] }); }
  function unhide(id: string) { change({ removed: state.changes.removed.filter((item) => item !== id) }); }
  function erase(item: Assignment) {
    save(item.id, (to) => to.deleteTodoItem(item.id), () => { unhide(item.id); show("Couldn’t delete", item.title, {}, true); });
  }

  const store = {
    get: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** Says where changes go. A different account starts clean. */
    connect(next: AssignmentSource, nextOwner: string) {
      if (owner !== null && owner !== nextOwner) {
        clearTimeout(timer);
        settles.forEach((settle) => clearTimeout(settle));
        settles.clear();
        tails.clear();
        pending = {};
        set(initialState);
      }
      source = next;
      owner = nextOwner;
      connected();
    },
    open(item: Assignment | null) { set({ sheet: { item } }); },
    closeSheet() { if (state.sheet) set({ sheet: null }); },

    /** Rejects when it can't be saved, so the window can stay open and say why. */
    async add(fields: AssignmentFields) {
      if (!source) await ready;
      const forOwner = owner;
      const saved = await source!.addTodoItem({ title: fields.title, dueDate: fields.dueDate, courseId: fields.courseId });
      if (owner !== forOwner) return;
      const item: Assignment = { id: saved.id, title: saved.title, dueDate: saved.dueDate, courseId: saved.courseId, course: fields.course, completed: saved.completed };
      close();
      change({ added: [...state.changes.added, item], fresh: item.id });
      setTimeout(() => { if (state.changes.fresh === item.id) set({ changes: { ...state.changes, fresh: null } }); }, freshTime);
      show("Added", item.title, { undo: () => { hide(item.id); erase(item); } });
    },
    complete(item: Assignment, done: boolean, { hold = true } = {}) {
      close();
      unsettle(item.id);
      const next = { ...item, completed: done };
      if (hold) {
        change({ settling: [...state.changes.settling, item.id] });
        settles.set(item.id, setTimeout(() => unsettle(item.id), holdTime));
      }
      write(next, item);
      show(done ? "Done" : "Not done", item.title, { undo: () => { unsettle(item.id); write(item, next); } });
    },
    edit(item: Assignment, fields: AssignmentFields) {
      // The same day keeps the time it had.
      const next = { ...item, ...fields, dueDate: fields.dueDate === dayOf(item.dueDate) ? item.dueDate : fields.dueDate };
      if (next.title === item.title && next.dueDate === item.dueDate && next.courseId === item.courseId) return;
      close();
      write(next, item);
      show("Saved", next.title, { undo: () => write(item, next) });
    },
    move(item: Assignment, dueDate: string, label: string) {
      close();
      const next = { ...item, dueDate };
      write(next, item);
      show(label, item.title, { undo: () => write(item, next) });
    },
    /** Goes from the lists now, and for good when the bar closes. */
    remove(item: Assignment) {
      close();
      hide(item.id);
      show("Deleted", item.title, { undo: () => unhide(item.id), commit: () => erase(item) });
    },
    say(label: string, title: string) { show(label, title); },
    /** The bar, for changes kept elsewhere: the calendar's events. `commit` runs when it closes without Undo. */
    offer: show,

    undo() {
      const { undo } = pending;
      pending = {};
      close();
      undo?.();
    },
    dismiss: close,
    hold() { clearTimeout(timer); },
    release() { if (state.bar) startTimer(); },
    /** The page is going away: finish what the bar was holding. */
    flush: close,
  };
  return store;
}

export const assignmentStore = createAssignmentStore();
