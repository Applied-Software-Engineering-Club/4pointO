import { expect, test, type Page } from "@playwright/test";

/**
 * The first-minute tour, in the demo. Its empty desktop ("Explore empty states") stands in for a
 * new account. The tour never opens on its own for one: setup and the empty desktop offer it.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
  });
});

const tour = (page: Page) => page.locator("dialog.tour");
const heading = (page: Page) => tour(page).getByRole("heading", { level: 2 });
const button = (page: Page, name: string) => tour(page).getByRole("button", { name, exact: true });
const professorSearch = (page: Page) => page.locator("#professor-widget-search");

async function openDesktop(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
}
/** A new account that skipped setup and asked to be shown around: the tour opens on its first stop. */
async function newAccount(page: Page) {
  await openDesktop(page);
  await page.getByRole("button", { name: "Explore empty states" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.locator(".first-class").getByRole("button", { name: "Show me around" }).click();
  await expect(heading(page)).toHaveText("Bring in your classes");
}
/** Waits long enough for an invite to have shown, if it were going to. */
async function noTour(page: Page) {
  await page.waitForTimeout(1200);
  await expect(tour(page)).toBeHidden();
}

test("a new account isn't interrupted: the tour waits until they ask for it", async ({ page }) => {
  await openDesktop(page);
  await noTour(page);
  await page.getByRole("button", { name: "Explore empty states" }).click();
  await expect(page.getByRole("button", { name: "Skip for now" })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await noTour(page);
  await expect(page.locator(".first-class")).toBeVisible();

  await page.locator(".first-class").getByRole("button", { name: "Show me around" }).click();
  await expect(heading(page)).toHaveText("Bring in your classes");
  await expect(tour(page)).toContainText("Step 1 of 6");
  await expect(tour(page).locator(".tour-guide .brand-mark")).toBeVisible();
  await button(page, "Skip tour").click();
  await expect(tour(page)).toBeHidden();
  await page.reload();
  await noTour(page);
});

test("the walkthrough moves through the real views, Back restores each one, and it ends back on Overview", async ({ page }) => {
  await newAccount(page);
  await expect(heading(page)).toHaveText("Bring in your classes");
  await expect(tour(page)).toContainText("Step 1 of 6");
  await expect(page.locator('[data-tour="dock-courses"]')).toBeVisible();
  await expect(tour(page).locator(".tour-ring")).toBeVisible();
  await button(page, "Next").click();
  await expect(heading(page)).toHaveText("Bring in your grades");
  await expect(tour(page)).toContainText("Open Grades to add this semester’s grades from a Canvas screenshot, or past ones from your transcript.");
  await button(page, "Next").click();
  await expect(heading(page)).toHaveText("Find a professor");
  await expect(tour(page)).toContainText("Step 3 of 6");
  // Overview is today, so Profs is pointed out in the dock.
  await expect(tour(page)).toContainText("Open Profs and type their name.");
  await expect(page.locator('[data-tour="dock-professors"]')).toBeVisible();
  await expect(tour(page).locator(".tour-ring")).toBeVisible();

  await button(page, "Next").click();
  await expect(heading(page)).toHaveText("Move between areas");
  await button(page, "Open Personal").click();
  await expect(page).toHaveURL(/\?view=personal$/);
  await expect(heading(page)).toHaveText("Start a study session");
  await expect(page.locator("#widget-focus")).toBeVisible();
  await expect(page.locator("#widget-focus .timer-status")).toHaveText("Ready");

  await button(page, "Back").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(heading(page)).toHaveText("Move between areas");
  await button(page, "Open Personal").click();
  await button(page, "Open Customize").click();
  await expect(heading(page)).toHaveText("Make it yours");
  await expect(tour(page)).toContainText("Step 6 of 6");
  await expect(page.locator(".widget-toolbox")).toBeVisible();

  await button(page, "Back").click();
  await expect(page.locator(".widget-toolbox")).toBeHidden();
  await expect(page).toHaveURL(/\?view=personal$/);
  await expect(heading(page)).toHaveText("Start a study session");
  await button(page, "Open Customize").click();
  await button(page, "Back to Overview").click();

  await expect(tour(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".widget-toolbox")).toBeHidden();
  await page.reload();
  await noTour(page);
});

test("Escape partway through leaves the student where they are", async ({ page }) => {
  await newAccount(page);
  for (let at = 0; at < 3; at++) await button(page, "Next").click();
  await button(page, "Open Personal").click();
  await expect(heading(page)).toHaveText("Start a study session");
  await page.keyboard.press("Escape");
  await expect(tour(page)).toBeHidden();
  await expect(page).toHaveURL(/\?view=personal$/);
  await expect(page.locator("#widget-focus")).toBeVisible();
  await page.goto("/");
  await noTour(page);
});

test("a hidden Focus timer drops its stop and stays hidden", async ({ page }) => {
  const personal = JSON.stringify([
    { id: "notes", column: 0, size: "medium", visible: true },
    { id: "calendar", column: 1, size: "medium", visible: true },
    { id: "focus", column: 2, size: "medium", visible: false },
  ]);
  await page.addInitScript((layout) => { if (!localStorage.getItem("4pointo.demo.v1.layout.personal.v3")) localStorage.setItem("4pointo.demo.v1.layout.personal.v3", layout); }, personal);
  await newAccount(page);
  await expect(tour(page)).toContainText("Step 1 of 5");
  for (let at = 0; at < 3; at++) await button(page, "Next").click();
  await button(page, "Open Personal").click();
  await expect(heading(page)).toHaveText("Make it yours");
  await expect(page.locator("#widget-focus")).toHaveCount(0);
  await button(page, "Back to Overview").click();
  expect(await page.evaluate(() => localStorage.getItem("4pointo.demo.v1.layout.personal.v3"))).toBe(personal);
});

test("anyone can replay it, and it leaves layout, notes and wallpaper as they were", async ({ page }) => {
  await openDesktop(page);
  await noTour(page);
  const saved = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((key) => !key.startsWith("4pointo.tour.")).map((key) => [key, localStorage.getItem(key)])));
  const before = await saved();
  await page.evaluate(() => { sessionStorage.setItem("4pointo.tour.replay", "1"); window.dispatchEvent(new Event("4pointo:tour")); });
  await expect(heading(page)).toHaveText("Welcome to 4pointO");
  for (const name of ["Show me around", "Next", "Next", "Next", "Open Personal", "Open Customize", "Back to Overview"]) await button(page, name).click();
  await expect(tour(page)).toBeHidden();
  expect(await saved()).toEqual(before);
});

test("it works from the keyboard alone, and announces each step", async ({ page }) => {
  await openDesktop(page);
  await page.evaluate(() => { sessionStorage.setItem("4pointo.tour.replay", "1"); window.dispatchEvent(new Event("4pointo:tour")); });
  await expect(heading(page)).toHaveText("Welcome to 4pointO");
  await expect(tour(page)).toContainText("Want a quick look around? I’ll show you where to bring in your classes and grades, find a professor, and start a study session.");
  await expect(heading(page)).toBeFocused();
  await expect(tour(page)).toHaveAttribute("aria-describedby", "tour-progress tour-body");
  await page.keyboard.press("Tab");
  await expect(button(page, "Skip tour")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Show me around")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Bring in your classes");
  await expect(heading(page)).toBeFocused();
  await expect(tour(page).locator("#tour-progress")).toHaveText("Step 1 of 6");
  await page.keyboard.press("Escape");
  await expect(tour(page)).toBeHidden();
});

test("with reduced motion the mark holds still, and at night the callout turns dark", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("4pointo.wallpaper", JSON.stringify("night")));
  await newAccount(page);
  await expect(tour(page).locator(".tour-guide")).toHaveCSS("animation-name", "none");
  await expect(tour(page).locator(".tour-callout")).toHaveCSS("background-color", "rgb(28, 31, 39)");
});

test("each stop is on screen, clear of the header and the callout", async ({ page }) => {
  await newAccount(page);
  const clear = async (selector: string) => {
    await expect(async () => {
      const [target, card, header] = await Promise.all([page.locator(selector).boundingBox(), tour(page).locator(".tour-callout").boundingBox(), page.locator(".workspace-header").boundingBox()]);
      const viewport = page.viewportSize()!;
      expect(target!.y).toBeGreaterThanOrEqual(0);
      expect(target!.y + Math.min(target!.height, 80)).toBeLessThanOrEqual(viewport.height);
      if (!selector.includes("workspace")) expect(target!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);
      const overlap = Math.min(target!.y + Math.min(target!.height, 80), card!.y + card!.height) - Math.max(target!.y, card!.y);
      const sideBySide = target!.x + target!.width <= card!.x || card!.x + card!.width <= target!.x;
      expect(overlap <= 0 || sideBySide).toBe(true);
    }).toPass({ timeout: 5000 });
  };
  await clear('[data-tour="dock-courses"]');
  await button(page, "Next").click();
  await button(page, "Next").click();
  await clear(await professorSearch(page).isVisible() ? '[data-tour="professor-search"]' : '[data-tour="dock-professors"]');
  await button(page, "Next").click();
  await clear('[data-tour="workspace-personal"]');
  await button(page, "Open Personal").click();
  await clear("#widget-focus");
});
