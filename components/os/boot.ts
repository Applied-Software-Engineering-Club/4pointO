import { wallpaperScript } from "./daypart";

export const bootKey = "4pointo.booted";
/**
 * Runs before first paint: picks the wallpaper for the time of day, and marks a returning visitor
 * in the same tab so they never see the splash flash.
 */
export const bootScript = `${wallpaperScript}try{if(sessionStorage.getItem("${bootKey}"))document.documentElement.dataset.booted="1"}catch(e){}`;
