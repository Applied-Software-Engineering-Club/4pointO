/** The three desktop workspaces, and the event the header tabs use to switch between them. */
export type Workspace = "overview" | "academic" | "personal";
export const workspaceEvent = "4pointo:workspace";
export const asView = (value: string | null): Workspace => value === "academic" || value === "personal" ? value : "overview";

/**
 * Runs `show` (which must render the new workspace synchronously) inside a view transition that
 * slides the widget grid sideways. Without view transitions, or with reduced motion, it just swaps.
 */
export function slideWorkspace(direction: "forward" | "back", show: () => void) {
  const root = document.documentElement;
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { show(); return; }
  root.dataset.workspaceSlide = direction;
  document.startViewTransition(show).finished.finally(() => { delete root.dataset.workspaceSlide; });
}
