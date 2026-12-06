/** The first-minute tour's rules and storage. No React here; the tour itself is FirstMinuteTour. */
import { isStoredLayout, normalizeLayout, starterLayout, type WidgetId, type WorkspaceView } from "../dashboard/widgets";

/** Fired when someone picks Replay tour. The request waits in sessionStorage until the desktop is showing. */
export const tourEvent = "4pointo:tour";
export const tourReplayKey = "4pointo.tour.replay";

/**
 * Whether the tour has been offered to an account: "eligible" from a new account's first visit
 * until it's finished or skipped, then "done". Missing means an account from before the tour,
 * which never gets the invite but can replay it. Kept on the device, per account.
 */
export type TourState = "eligible" | "done";
export const tourKey = (userId: string) => `4pointo.tour.${userId}`;
export const isTourState = (value: unknown): value is TourState => value === "eligible" || value === "done";

export type TourStep = "welcome" | "classes" | "grades" | "professor" | "personal" | "focus" | "customize";
/** A hidden Focus timer drops its stop; nothing is ever added to someone's layout for the tour. */
export const tourSteps = (focusShown: boolean): TourStep[] => ["welcome", "classes", "grades", "professor", "personal", ...(focusShown ? ["focus" as const] : []), "customize"];

/** Whether a widget shows on a workspace, from its saved layout (as stored) or the starter one. */
export function widgetShown(stored: string | null, view: WorkspaceView, id: WidgetId) {
  let layout = starterLayout(view);
  try {
    const parsed: unknown = stored === null ? null : JSON.parse(stored);
    if (isStoredLayout(parsed)) layout = normalizeLayout(parsed, view);
  } catch { /* A broken saved layout shows the starter one. */ }
  return layout.some((item) => item.id === id && item.visible);
}

/** Replays the tour from Overview: right away on the desktop, or once it's back from an app. */
export function replayTour() {
  try { sessionStorage.setItem(tourReplayKey, "1"); } catch { /* The event below still works on the desktop. */ }
  window.dispatchEvent(new Event(tourEvent));
}
