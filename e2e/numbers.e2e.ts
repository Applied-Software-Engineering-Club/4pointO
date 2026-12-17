import { expect, test } from "@playwright/test";

/** The club's numbers page. The demo shows sample numbers; the live site only shows it to admins. */
test("the numbers page shows the funnel, invites by class, and recent days", async ({ page }) => {
  await page.addInitScript(() => { sessionStorage.setItem("4pointo.booted", "1"); sessionStorage.setItem("4pointo.locked", "1"); });
  await page.goto("/numbers");
  await expect(page.getByRole("heading", { level: 1, name: "Numbers" })).toBeVisible();
  await expect(page.getByRole("note")).toHaveText("Sample numbers. The live site shows real ones.");
  const steps = page.locator(".numbers-funnel li .numbers-label");
  await expect(steps).toHaveText(["Visited", "Looked around the sample", "Signed up", "Finished setup", "Came back in their first week"]);
  await expect(page.locator(".numbers-funnel li").nth(2)).toContainText("% of the step before");
  await expect(page.getByRole("table", { name: "Invite links by class" }).getByRole("row")).toHaveCount(5);
  await expect(page.getByRole("table", { name: "Each step by day, newest first" }).locator("tbody tr")).toHaveCount(14);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
});

test("the privacy page says what's counted", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Counted, not tracked" })).toBeVisible();
  await expect(page.locator("#privacy-counts + p")).toContainText("never who did what");
});
