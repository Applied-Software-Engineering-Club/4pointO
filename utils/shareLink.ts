/** Phones and tablets, where the share sheet is how things get sent. */
export const hasTouch = () => window.matchMedia("(pointer: coarse)").matches;
/** The student closed the share sheet, which isn't an error. */
export const closedSheet = (caught: unknown) => caught instanceof Error && caught.name === "AbortError";

/**
 * On a phone this opens the share sheet; elsewhere it copies the link. "manual" means neither
 * worked, so show the link to copy by hand.
 */
export async function shareLink({ title, text, url }: { title: string; text: string; url: string }): Promise<"shared" | "copied" | "closed" | "manual"> {
  try {
    if (navigator.share && hasTouch()) {
      await navigator.share({ title, text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (caught) {
    return closedSheet(caught) ? "closed" : "manual";
  }
}
