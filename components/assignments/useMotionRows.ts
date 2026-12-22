"use client";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../os/motion";

type Row = { id: string; phase: "in" | "enter" | "leave" };
type State<T> = { key: string; scope: string; rows: Row[]; seen: T[] };
const plain = (ids: string[]): Row[] => ids.map((id) => ({ id, phase: "in" }));

/** The new order, with rows that just left kept beside the neighbour they had, to fold away. */
export function mergeRows(before: Row[], ids: string[]): Row[] {
  const known = new Map(before.map((row) => [row.id, row.phase]));
  const next: Row[] = ids.map((id) => ({ id, phase: known.has(id) && known.get(id) !== "leave" ? "in" : "enter" }));
  const staying = new Set(ids);
  before.forEach((row, index) => {
    if (staying.has(row.id)) return;
    const above = index ? next.findIndex((item) => item.id === before[index - 1].id) : -1;
    next.splice(above + 1, 0, { id: row.id, phase: "leave" });
  });
  return next;
}

/**
 * Rows fold away when they leave a list and unfold when they join it, so the ones below glide.
 * Give each row's element `data-row={id}`, directly inside the element holding `setList` as its ref. A new `scope`
 * (another tab, say) simply swaps the rows; so does everything while `on` is false or motion is reduced.
 */
export function useMotionRows<T extends { id: string }>(items: T[], { on, scope = "" }: { on: boolean; scope?: string }) {
  const list = useRef<HTMLElement | null>(null);
  const running = useRef(new Map<string, Animation>());
  const ids = items.map((item) => item.id);
  const key = ids.join("\n");
  const [state, setState] = useState<State<T>>({ key, scope, rows: plain(ids), seen: items });
  if (state.key !== key || state.scope !== scope) {
    const still = !on || state.scope !== scope || prefersReducedMotion();
    setState({ key, scope, rows: still ? plain(ids) : mergeRows(state.rows, ids), seen: [...items, ...state.seen.filter((item) => !ids.includes(item.id))] });
  }

  useLayoutEffect(() => {
    for (const row of state.rows) {
      if (row.phase === "in") continue;
      const element = list.current?.querySelector<HTMLElement>(`:scope > [data-row="${CSS.escape(row.id)}"]`);
      const drop = () => setState((current) => ({ ...current, rows: row.phase === "leave" ? current.rows.filter((item) => item.id !== row.id || item.phase !== "leave") : current.rows }));
      if (!element) { if (row.phase === "leave") queueMicrotask(drop); continue; }
      running.current.get(row.id)?.cancel();
      const style = getComputedStyle(element);
      const open = { height: `${element.offsetHeight}px`, paddingTop: style.paddingTop, paddingBottom: style.paddingBottom, marginTop: style.marginTop, opacity: 1, overflow: "hidden" };
      const shut = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", opacity: 0, overflow: "hidden" };
      const leaving = row.phase === "leave";
      if (leaving && element.contains(document.activeElement)) {
        // Someone ticking with the keyboard carries on from the next row rather than from the top of the page.
        const next = [element.nextElementSibling, element.previousElementSibling].find((sibling) => sibling && !sibling.hasAttribute("inert"));
        next?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
      }
      const animation = element.animate(leaving ? [open, shut] : [shut, open], { duration: leaving ? 260 : 320, easing: "cubic-bezier(.2, .8, .2, 1)", fill: leaving ? "forwards" : "none" });
      running.current.set(row.id, animation);
      if (leaving) animation.onfinish = drop;
    }
  }, [state.rows]);

  const find = (id: string) => items.find((item) => item.id === id) ?? state.seen.find((item) => item.id === id);
  const setList = useCallback((element: HTMLElement | null) => { list.current = element; }, []);
  return { setList, rows: state.rows.flatMap((row) => { const item = find(row.id); return item ? [{ item, leaving: row.phase === "leave" }] : []; }) };
}
