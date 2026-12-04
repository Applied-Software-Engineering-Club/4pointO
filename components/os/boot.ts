import { wallpaperScript } from "./daypart";
import { privacyScript } from "./privacy";

export const bootKey = "4pointo.booted";
/**
 * Runs before first paint: picks the wallpaper for the time of day, blurs private widgets, and
 * marks a returning visitor in the same tab so they never see the splash flash.
 */
export const bootScript = `${wallpaperScript}${privacyScript}try{if(sessionStorage.getItem("${bootKey}"))document.documentElement.dataset.booted="1"}catch(e){}`;
