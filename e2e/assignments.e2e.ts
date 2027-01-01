import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Assignments can be added from anywhere, opened to change, and any change undone. The desktop and
 * Courses show the same thing, and it's still there after a reload. The demo's day is Mon, Oct 19 2026.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
    localStorage.setItem("4pointo.tour.demo", JSON.stringify("done")); // The tour has its own tests.
  });
});
const card = (page: Page, id: string) => page.locator(`.dashboard-grid .card-${id}`);
const sheet = (page: Page) => page.locator(".assignment-sheet");
const line = (page: Page) => sheet(page).getByLabel("What’s due?");
const bar = (page: Page) => page.locator(".undo-region");
const undo = (page: Page) => bar(page).getByRole("button", { name: "Undo" });
const courses = (page: Page) => page.getByRole("region", { name: "Assignments" });

test("one line adds an assignment with its class and day, on the desktop and in Courses", async ({ page }) => {
  await page.goto("/");
  await card(page, "priorities").getByRole("button", { name: "Add an assignment" }).click();
  await expect(line(page)).toBeFocused();
  await line(page).fill("Lab 5 CS 147 today 5pm");
  await expect(sheet(page).getByLabel("Class")).toHaveValue(/.+/);
  await expect(sheet(page).getByLabel("Due", { exact: true })).toHaveValue("2026-10-19");
  await expect(sheet(page).locator(".assignment-reads")).toHaveText("Lab 5 (5 PM) · CS 147 · Mon, Oct 19");
  await line(page).press("Enter");
  await expect(sheet(page)).toBeHidden();
  await expect(bar(page)).toContainText("Added Lab 5 (5 PM)");
  await expect(card(page, "priorities")).toContainText("Lab 5 (5 PM)");

  await page.goto("/syllabus-tracker");
  await expect(courses(page).getByRole("list", { name: "This week" })).toContainText("Lab 5 (5 PM)");
});

test("a class or day it picked can be changed or cleared before saving", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  await courses(page).getByRole("button", { name: "Add assignment" }).click();
  await line(page).fill("SAT prep");
  await expect(sheet(page).locator(".assignment-reads")).toContainText("prep · Sat, Oct 24");
  await sheet(page).getByRole("button", { name: "No date" }).click();
  await expect(sheet(page).locator(".assignment-reads")).toHaveText("SAT prep");
  await sheet(page).getByLabel("Class").selectOption("STAT 95");
  await sheet(page).getByRole("button", { name: "Next week" }).click();
  await sheet(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(courses(page).getByRole("list", { name: "Next week" }).getByRole("listitem").filter({ hasText: "SAT prep" })).toContainText("STAT 95");

  await courses(page).getByRole("button", { name: "Add assignment" }).click();
  await line(page).fill("CS 147 fri");
  await line(page).press("Enter");
  await expect(sheet(page).getByRole("alert")).toHaveText("Give it a name.");
});

test("N opens it, but not while typing, and can be turned off", async ({ page, isMobile }) => {
  test.skip(isMobile, "A keyboard shortcut");
  await page.goto("/?view=personal");
  const note = page.getByRole("textbox", { name: "Personal note" });
  await note.click();
  await page.keyboard.press("n");
  await expect(sheet(page)).toBeHidden();
  await note.blur();
  await page.keyboard.press("n");
  await expect(line(page)).toBeFocused();
  await expect(line(page)).toHaveValue("");
  await sheet(page).getByRole("checkbox").uncheck();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
  await page.keyboard.press("n");
  await expect(sheet(page)).toBeHidden();
});

test("search can add one too", async ({ page }) => {
  await page.goto("/gpa-calc");
  await page.getByRole("button", { name: "Search apps and pages" }).click();
  await page.getByRole("combobox", { name: "Search apps and pages" }).fill("add assignment");
  await page.keyboard.press("Enter");
  await expect(line(page)).toBeFocused();
});

test("an assignment opens to change its title, class and day, and the change stays", async ({ page }) => {
  await page.goto("/");
  await card(page, "priorities").getByRole("button", { name: "Edit Midterm 2" }).click();
  await expect(sheet(page).getByLabel("Title")).toHaveValue("Midterm 2");
  await expect(sheet(page).getByLabel("Due", { exact: true })).toHaveValue("2026-10-23");
  await sheet(page).getByLabel("Title").fill("Midterm 2, room 135");
  await sheet(page).getByRole("button", { name: "Tomorrow" }).click();
  await sheet(page).getByRole("button", { name: "Save" }).click();
  const row = card(page, "priorities").getByRole("listitem").filter({ hasText: "Midterm 2, room 135" });
  await expect(row).toContainText("Exam tomorrow");
  await page.reload();
  await expect(row).toContainText("Exam tomorrow · CS 147");
  await page.goto("/syllabus-tracker");
  await expect(courses(page).getByRole("listitem").filter({ hasText: "Midterm 2, room 135" })).toContainText("Tue, Oct 20");
});

test("deleting can be undone, and otherwise lasts", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  const remove = courses(page).getByRole("button", { name: "Delete Problem set 6" });
  await remove.click();
  await expect(bar(page)).toContainText("Deleted Problem set 6");
  await expect(remove).toHaveCount(0);
  await expect(courses(page).getByRole("heading", { name: /^Next week/ })).toHaveCount(0); // Its week goes with it.
  await undo(page).click();
  await expect(remove).toBeVisible();

  await remove.click();
  await expect(remove).toHaveCount(0);
  await page.goto("/"); // Leaving while the bar is still up finishes the delete.
  await expect(card(page, "assignments")).toContainText("Eigenvalues worksheet");
  await expect(card(page, "assignments")).not.toContainText("Problem set 6");
});

test("a ticked row holds, shown as done, then folds away; undo brings it back", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await expect(card(page, "priorities").getByRole("listitem")).toHaveCount(3);
  await page.clock.pauseAt(Date.now() + 3_600_000); // Time moves only when told to, so the hold can't be missed.
  const picks = card(page, "priorities");
  const box = picks.getByRole("checkbox", { name: /Mark Probability practice/ });
  await box.click();
  await expect(box).toBeChecked();
  await expect(bar(page)).toContainText("Done Probability practice");
  const row = page.locator('.card-priorities [data-row="demo-task-2"]');
  await page.clock.runFor(600);
  await expect(row).toBeVisible();
  // From here on it's folding: watch that it never shows as unticked again.
  await row.locator("input").evaluate((input: HTMLInputElement) => { const seen: boolean[] = []; Object.assign(window, { ticks: seen }); new MutationObserver(() => seen.push(input.checked)).observe(input.closest("li")!, { attributes: true, subtree: true, childList: true }); });
  await page.clock.runFor(200);
  await expect(row).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { ticks: boolean[] }).ticks)).not.toContain(false);
  await expect(picks.getByRole("listitem")).toHaveCount(3);
  await expect(card(page, "assignments").getByRole("button", { name: /Completed/ })).toContainText("2");
  await undo(page).click();
  await expect(box).not.toBeChecked();
  await expect(card(page, "assignments").getByRole("button", { name: /Completed/ })).toContainText("1");
  await expect(bar(page)).toBeEmpty();
});

test("with reduced motion a ticked row goes at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await card(page, "priorities").getByRole("checkbox", { name: "Mark Probability practice complete" }).click();
  expect(await page.locator(".card-priorities [data-row]").filter({ hasText: "Probability practice" }).count()).toBe(0);
});

test("Courses open over the desktop changes the desktop behind it", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone Courses covers the desktop");
  await page.goto("/");
  await page.getByRole("link", { name: /^Courses:/ }).click();
  const floating = page.locator(".floating-window");
  await floating.getByRole("checkbox", { name: "Cache simulator" }).click();
  await expect(card(page, "priorities")).not.toContainText("Cache simulator");
  await expect(floating.getByText("Completed · 2")).toBeVisible();
});

/** A real finger, through the browser's own touch handling. */
async function drag(page: Page, row: Locator, by: { x?: number; y?: number }) {
  await row.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  const at = (await row.boundingBox())!;
  const from = { x: by.x && by.x < 0 ? at.x + at.width - 60 : at.x + 120, y: at.y + at.height / 2 };
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let step = 1; step <= 8; step++) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (by.x ?? 0) * step / 8, y: from.y + (by.y ?? 0) * step / 8 }] });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("on a phone, right finishes a row and left moves it to tomorrow", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Swiping is for fingers");
  await page.goto("/syllabus-tracker");
  const row = (title: string) => courses(page).getByRole("listitem").filter({ hasText: title });
  await drag(page, row("Midterm 2"), { x: -160 });
  await expect(bar(page)).toContainText("Moved to tomorrow Midterm 2");
  await expect(row("Midterm 2")).toContainText("Tue, Oct 20");
  await expect(sheet(page)).toBeHidden(); // Letting go isn't a tap.
  await undo(page).click();
  await expect(row("Midterm 2")).toContainText("Fri, Oct 23");

  await drag(page, row("Midterm 2"), { x: 160 });
  await expect(bar(page)).toContainText("Done Midterm 2");
  await expect(courses(page).getByText("Completed · 2")).toBeVisible();

  // A short pull springs back, and scrolling past isn't a swipe.
  await drag(page, row("Cache simulator"), { x: 50 });
  await drag(page, row("Cache simulator"), { y: -160 });
  await expect(courses(page).getByRole("checkbox", { name: "Cache simulator" })).not.toBeChecked();
  await expect(bar(page)).not.toContainText("Cache simulator");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
