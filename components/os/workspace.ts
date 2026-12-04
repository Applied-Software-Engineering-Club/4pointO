/** The three desktop workspaces, and the event the header tabs use to switch between them. */
export type Workspace = "overview" | "academic" | "personal";
export const workspaceEvent = "4pointo:workspace";
export const asView = (value: string | null): Workspace => value === "academic" || value === "personal" ? value : "overview";

/**
 * Runs `show` (which must render the new workspace synchronously), then slides the new widgets in
 * from the side they sit on. It animates the live page rather than a view-transition snapshot, so
 * the tabs keep taking taps mid-slide: a quick second tap just starts the next slide.
 */
export function slideWorkspace(direction: "forward" | "back", show: () => void) {
  show();
  const grid = document.querySelector<HTMLElement>(".dashboard-grid");
  if (!grid || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  grid.getAnimations().filter((animation) => animation.id === "workspace-slide").forEach((animation) => animation.cancel());
  const from = direction === "forward" ? "40px" : "-40px";
  grid.animate([{ opacity: 0, translate: from, filter: "blur(3px)" }, { opacity: 1, translate: "0", filter: "blur(0)" }], { id: "workspace-slide", duration: 300, easing: "cubic-bezier(.2, .8, .2, 1)" });
}
