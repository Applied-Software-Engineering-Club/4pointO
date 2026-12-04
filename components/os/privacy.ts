/**
 * Private widgets: the student marks widgets private, and while "hide private widgets" is on those
 * cards are blurred for anyone looking at the screen. Pure data and the pre-paint script; no React.
 */
import { widgetCatalog, type WidgetId } from "../dashboard/widgets";

export const privateKey = "4pointo.private-widgets";
export const hidePrivateKey = "4pointo.hide-private";
/** Fired when private widgets are hidden again, so any card someone peeked at closes too. */
export const concealEvent = "4pointo:conceal";

export function isWidgetIds(value: unknown): value is WidgetId[] {
  return Array.isArray(value) && value.every((id) => typeof id === "string" && id in widgetCatalog);
}
export const isFlag = (value: unknown): value is boolean => typeof value === "boolean";

/** The value of <html data-conceal>: the widgets to blur right now, or null for none. */
export function concealValue(ids: readonly string[], hide: boolean) {
  const known = ids.filter((id) => id in widgetCatalog);
  return hide && known.length ? known.join(" ") : null;
}

/** Same rule as concealValue, run before first paint so a private card never flashes on load. */
export const privacyScript = `try{var w=JSON.parse(localStorage.getItem("${privateKey}")||"[]"),h=JSON.parse(localStorage.getItem("${hidePrivateKey}")||"true");if(h!==false&&Array.isArray(w)&&w.length)document.documentElement.dataset.conceal=w.join(" ")}catch(e){}`;
