export const bootKey = "4pointo.booted";
/** Runs before first paint, so a returning visitor in the same tab never sees the splash flash. */
export const bootScript = `try{if(sessionStorage.getItem("${bootKey}"))document.documentElement.dataset.booted="1"}catch(e){}`;
