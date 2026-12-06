import { wallpaperScript } from "./daypart";
import { privacyScript } from "./privacy";

export const bootKey = "4pointo.booted";

/**
 * The splash plays once per tab, but someone who follows a link here from another site (a GitHub
 * profile, a search result, a message) gets it again, even in a tab that has already seen it.
 * A reload, Back/Forward, and the return from Google or Supabase after signing in don't count.
 */
export const replaySplashScript = `try{var n=performance.getEntriesByType("navigation")[0],r=document.referrer,u=r&&new URL(r);if(n&&n.type==="navigate"&&u&&u.origin!==location.origin&&!/(^|\\.)(accounts\\.google\\.com|supabase\\.co)$/.test(u.hostname))sessionStorage.removeItem("${bootKey}")}catch(e){}`;

/**
 * Runs before first paint: picks the wallpaper for the time of day, blurs private widgets, and
 * marks a returning visitor in the same tab so they never see the splash flash.
 */
export const bootScript = `${wallpaperScript}${privacyScript}${replaySplashScript}try{if(sessionStorage.getItem("${bootKey}"))document.documentElement.dataset.booted="1"}catch(e){}`;

/**
 * Holds on to the browser's offer to install the app (see install.ts). Chrome can make it while the
 * page is still loading, before Next runs its scripts, so this one sits inline in <head>.
 */
export const installPromptScript = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e});`;
