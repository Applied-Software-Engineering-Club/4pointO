import { flushSync } from "react-dom";

/** The three desktop workspaces, and the event the header tabs use to switch between them. */
export type Workspace = "overview" | "academic" | "personal";
export const workspaces: Workspace[] = ["overview", "academic", "personal"];
export const workspaceHref = (view: Workspace) => view === "overview" ? "/" : `/?view=${view}`;
export const workspaceEvent = "4pointo:workspace";
export const asView = (value: string | null): Workspace => value === "academic" || value === "personal" ? value : "overview";

/**
 * Runs `show` (which must render the new workspace synchronously), then slides the new widgets in
 * from the side they sit on. It animates the live page rather than a view-transition snapshot, so
 * the tabs keep taking taps mid-slide: a quick second tap just starts the next slide.
 */
/**
 * Switches the desktop to another workspace in the browser, as the header tabs do: no trip to the
 * server, and the widgets slide over from the side the tab sits on.
 */
export function switchWorkspace(target: Workspace) {
  // Read where we are from the address bar, not the last render: a quick second tap can land
  // before the first one's URL change has re-rendered the tabs.
  const current = asView(new URLSearchParams(window.location.search).get("view"));
  if (target === current) return;
  window.scrollTo({ top: 0, behavior: "instant" });
  const show = () => {
    flushSync(() => { window.dispatchEvent(new CustomEvent(workspaceEvent, { detail: target })); });
    window.history.pushState(null, "", workspaceHref(target));
  };
  // Workspaces sit side by side: moving right slides the widgets left, and back again.
  slideWorkspace(workspaces.indexOf(target) > workspaces.indexOf(current) ? "forward" : "back", show);
}

export function slideWorkspace(direction: "forward" | "back", show: () => void) {
  show();
  const grid = document.querySelector<HTMLElement>(".dashboard-grid");
  if (!grid || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  grid.getAnimations().filter((animation) => animation.id === "workspace-slide").forEach((animation) => animation.cancel());
  const from = direction === "forward" ? "40px" : "-40px";
  grid.animate([{ opacity: 0, translate: from, filter: "blur(3px)" }, { opacity: 1, translate: "0", filter: "blur(0)" }], { id: "workspace-slide", duration: 300, easing: "cubic-bezier(.2, .8, .2, 1)" });
}
