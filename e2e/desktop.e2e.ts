import { expect, test, type Page } from "@playwright/test";

// Start each test on the desktop itself: skip the boot splash and the demo's lock screen.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
});

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name, exact: true });
const card = (page: Page, id: string) => page.locator(`.dashboard-grid .card-${id}`);

test("the tabs switch between workspaces", async ({ page }) => {
  await tab(page, "Academic").click();
  await expect(page).toHaveURL(/\?view=academic$/);
  await expect(card(page, "finals")).toBeVisible();

  await tab(page, "Personal").click();
  await expect(page).toHaveURL(/\?view=personal$/);
  await expect(page.locator(".dashboard-grid .dashboard-card")).toHaveCount(3);

  await tab(page, "Overview").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(card(page, "professor")).toBeVisible();
});

test("a quick second tap lands on the tab tapped last", async ({ page }) => {
  await tab(page, "Academic").click();
  // A finger doesn't wait for the slide to finish: tap the spot right away, like a person would.
  // (A normal click waits until the tab can take it, which would hide a dropped tap.)
  await tab(page, "Personal").click({ force: true });
  await expect(page).toHaveURL(/\?view=personal$/);
  await expect(tab(page, "Personal")).toHaveAttribute("aria-current", "page");
  await expect(card(page, "notes")).toBeVisible();
  await expect(card(page, "finals")).toHaveCount(0);
});

test("customize switches a widget off and back on", async ({ page }) => {
  await page.getByRole("button", { name: "Customize" }).click();
  const toolbox = page.getByRole("region", { name: "Customize" });
  await expect(toolbox).toBeVisible();

  const focus = toolbox.getByRole("switch", { name: "Show Focus timer" });
  await focus.uncheck();
  await expect(card(page, "focus")).toHaveCount(0);
  await focus.check();
  await expect(card(page, "focus")).toBeVisible();

  await toolbox.getByRole("button", { name: "Done" }).click();
  await expect(toolbox).toHaveCount(0);
});

test("the day in a sentence, and the weeks ahead with the busiest one picked", async ({ page }) => {
  const brief = page.locator(".daily-brief .sr-only");
  await expect(brief).toHaveText("3 things are due today, starting with Probability practice at 5 PM. CS 147 Midterm 2 is on Friday.");
  await card(page, "priorities").getByRole("checkbox", { name: "Mark Probability practice complete" }).click();
  await expect(brief).toHaveText("2 things are due today, starting with Cache simulator at 6 PM. CS 147 Midterm 2 is on Friday.");

  const weeks = page.locator(".weeks-ahead");
  await expect(weeks.getByRole("listitem")).toHaveCount(9);
  await expect(weeks.getByRole("heading")).toHaveText("Week of Dec 14Busiest");
  await expect(weeks.locator("p")).toContainText("3 exams");
  await weeks.getByRole("button", { name: /^This week,/ }).click();
  await expect(weeks.getByRole("button", { name: /^This week,/ })).toHaveAttribute("aria-pressed", "true");
  await expect(weeks.getByRole("heading")).toHaveText("This week");
  await expect(weeks.locator("p")).toContainText("1 exam and 3 other assignments");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await tab(page, "Academic").click();
  await expect(weeks).toHaveCount(0);
  await expect(page.locator(".daily-brief")).toHaveCount(0);
});

test("times are to the hour: the class that's really next, and how long until something is due", async ({ page }) => {
  // The demo's day stands still at 9:41 AM on a Monday.
  await expect(card(page, "next").getByRole("heading", { level: 2 }).first()).toHaveText("Up next · Today");
  const row = card(page, "assignments").getByRole("listitem").filter({ hasText: "Probability practice" });
  await expect(row.locator(".status-chip")).toHaveText("In 7 hr");
  await expect(card(page, "assignments").getByRole("listitem").filter({ hasText: "Graph problem set" }).locator(".status-chip")).toHaveText("Today");
  await expect(card(page, "priorities").getByRole("listitem").filter({ hasText: "Probability practice" })).toContainText("Due in 7 hr");
});

test("do next keeps the week's exam in view and moves up when one is ticked off", async ({ page }) => {
  const picks = card(page, "priorities").getByRole("listitem");
  await expect(picks).toHaveCount(3);
  await expect(picks.filter({ hasText: "Midterm 2" })).toContainText("Exam in 4 days");

  await card(page, "priorities").getByRole("checkbox", { name: "Mark Probability practice complete" }).click(); // the row leaves the list, so it never shows as checked
  await expect(picks.filter({ hasText: "Probability practice" })).toHaveCount(0);
  await expect(picks.filter({ hasText: "Graph problem set" })).toContainText("Due today");
  await expect(picks).toHaveCount(3);
});

test("on a phone the header is clear at the top and frosted once the page scrolls under it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The phone header");
  const header = page.locator(".workspace-header");
  await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(header).toHaveCSS("backdrop-filter", "none");

  await page.mouse.wheel(0, 400);
  await expect(page.locator("html")).toHaveAttribute("data-scrolled", "");
  await page.mouse.wheel(0, -100);
  await expect(header).not.toHaveCSS("backdrop-filter", "none");
  await expect(header).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("the scene wallpapers switch the desktop's look and theme, and stay after a reload", async ({ page }) => {
  const html = page.locator("html");
  await page.getByRole("button", { name: "Customize" }).click();
  const picker = page.getByRole("group", { name: "Wallpaper" });
  await picker.getByRole("button", { name: "Coast" }).click();
  await expect(html).toHaveAttribute("data-scene", "coast");
  await expect(html).toHaveAttribute("data-daypart", "night");
  await expect(page.locator(".scene-coast")).toHaveCSS("opacity", "1");
  await page.reload();
  await expect(html).toHaveAttribute("data-scene", "coast");

  await page.getByRole("button", { name: "Customize" }).click();
  await picker.getByRole("button", { name: "Paper" }).click();
  await expect(html).toHaveAttribute("data-scene", "paper");
  await expect(html).toHaveAttribute("data-daypart", "day");
  await picker.getByRole("button", { name: "Sunset" }).click();
  await expect(html).not.toHaveAttribute("data-scene", /./);
  await expect(html).toHaveAttribute("data-daypart", "dusk");
});

test("opening a second app from the dock replaces the first, so closing it returns to the desktop", async ({ page, isMobile }) => {
  const dockApp = (name: string) => page.getByRole("navigation", { name: "Apps" }).getByRole("link", { name: new RegExp(`^${name}:`) });
  const windows = page.locator(".floating-window");
  await dockApp("Degree").click();
  await expect(windows).toHaveAttribute("data-app", "degree");
  await dockApp("Profs").click();
  await expect(windows).toHaveAttribute("data-app", "professors");
  await expect(windows).toHaveCount(1);
  await (isMobile ? windows.getByRole("button", { name: "Done" }) : page.getByRole("button", { name: "Close Profs" })).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(windows).toHaveCount(0);
});
