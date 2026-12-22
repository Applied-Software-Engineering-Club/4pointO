import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * The calendar shows real weeks with the student's classes, events and due work: a week with hours on
 * a laptop, one day at a time on a phone. The demo's moment is Mon, Oct 19 2026, 9:41 AM.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
    localStorage.setItem("4pointo.tour.demo", JSON.stringify("done")); // The tour has its own tests.
  });
});
const calendar = (page: Page) => page.getByRole("region", { name: "Calendar" });
const block = (page: Page, name: string | RegExp) => calendar(page).getByRole("button", { name });
const heading = (page: Page) => calendar(page).getByRole("heading", { level: 2 });
const bar = (page: Page) => page.locator(".undo-region");
const undo = (page: Page) => bar(page).getByRole("button", { name: "Undo" });
const sheet = (page: Page) => page.locator("dialog[open]");
const dueOn = (page: Page, day: string) => calendar(page).getByRole("list", { name: `Due ${day}` });
const open = async (page: Page) => { await page.goto("/syllabus-tracker?tab=calendar"); await expect(block(page, /Graph practice/)).toBeVisible(); };
const centre = async (item: Locator) => { const box = (await item.boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y + 4, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

test("weeks are real: back, forward and today, with classes in each", async ({ page }) => {
  await open(page);
  await expect(heading(page)).toHaveText("Oct 19 – 25");
  await expect(calendar(page).getByRole("button", { name: "Today" })).toBeDisabled();
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(heading(page)).toHaveText("Oct 26 – Nov 1");
  await expect(block(page, /CS 146/)).toBeVisible();
  await page.getByRole("button", { name: "Previous week" }).click();
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(heading(page)).toHaveText("Oct 12 – 18");
  await calendar(page).getByRole("button", { name: "Today" }).click();
  await expect(heading(page)).toHaveText("Oct 19 – 25");
});

test("the laptop's week has its days, the time now and what's due", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone shows one day");
  await open(page);
  await expect(calendar(page).getByRole("heading", { level: 3 })).toHaveCount(7);
  await expect(calendar(page).locator("[aria-current=date]")).toContainText("Monday, October 19");
  await expect(dueOn(page, "Monday, October 19").getByRole("listitem")).toHaveCount(3);
  await expect(dueOn(page, "Friday, October 23")).toContainText("Midterm 2");
  await expect(calendar(page).locator(".rbc-current-time-indicator")).toBeVisible();
  // Each class sits under its own day.
  const day = (await calendar(page).locator(".cal-day").nth(2).boundingBox())!;
  const linear = await centre(block(page, /MATH 129A/).last());
  expect(linear.x).toBeGreaterThan(day.x);
  expect(linear.x).toBeLessThan(day.x + day.width);
});

test("due work drags to another day, and undo brings it back", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone the edit window moves it");
  await open(page);
  const item = dueOn(page, "Friday, October 23").getByRole("listitem");
  const thursday = await centre(calendar(page).locator(".cal-day").nth(3));
  await drag(page, await centre(item), { x: thursday.x, y: thursday.y + 160 }); // Anywhere down the day will do.
  await expect(bar(page)).toContainText("Moved to Thu, Oct 22 Midterm 2");
  await expect(dueOn(page, "Thursday, October 22")).toContainText("Midterm 2");
  await expect(sheet(page)).toHaveCount(0); // Letting go isn't a click.
  await undo(page).click();
  await expect(dueOn(page, "Friday, October 23")).toContainText("Midterm 2");
});

test("due work can be ticked and edited here, and the desktop agrees", async ({ page }) => {
  await open(page);
  await calendar(page).getByRole("checkbox", { name: "Cache simulator" }).click();
  await expect(bar(page)).toContainText("Done Cache simulator");
  await expect(calendar(page).getByRole("checkbox", { name: "Cache simulator" })).toBeChecked(); // It stays on its day.
  await calendar(page).getByRole("button", { name: "Edit Graph problem set" }).click();
  await sheet(page).getByRole("button", { name: "Tomorrow" }).click();
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(calendar(page).getByRole("list", { name: /^Due/ }).first()).not.toContainText("Graph problem set");
  await page.goto("/");
  await expect(page.locator(".dashboard-grid")).toContainText("Graph problem set");
  await expect(page.locator(".card-priorities")).not.toContainText("Cache simulator");
});

test("an event is added, changed, deleted and brought back", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Add event" }).click();
  await expect(sheet(page).getByLabel("Title")).toBeFocused();
  await expect(sheet(page).getByLabel("Day")).toHaveValue("1"); // The day being looked at.
  await expect(sheet(page)).toContainText("Repeats every week.");
  await sheet(page).getByLabel("Title").fill("Tutoring");
  await sheet(page).getByLabel("Starts").selectOption({ label: "4:30 PM" });
  await expect(sheet(page).getByLabel("Ends")).toHaveValue(String(17.5 * 60)); // Moving the start keeps the hour.
  await sheet(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(bar(page)).toContainText("Added Tutoring");
  await expect(block(page, /Tutoring/)).toBeVisible();

  await page.getByRole("button", { name: "Next week" }).click();
  await block(page, /Tutoring/).click();
  await sheet(page).getByLabel("Title").fill("Math tutoring");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(block(page, /Math tutoring/)).toBeVisible();

  await block(page, /Math tutoring/).click();
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await expect(block(page, /Math tutoring/)).toHaveCount(0);
  await undo(page).click();
  await expect(block(page, /Math tutoring/)).toBeVisible();
  await page.reload();
  await expect(block(page, /Math tutoring/)).toBeVisible();

  await block(page, /Math tutoring/).click();
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await expect(block(page, /Math tutoring/)).toHaveCount(0);
  await page.goto("/"); // Leaving while the bar is up finishes the delete.
  await open(page);
  await expect(block(page, /Math tutoring/)).toHaveCount(0);
});

test("on the laptop, events drag and empty time adds one; classes stay put", async ({ page, isMobile }) => {
  test.skip(isMobile, "The hours are for wide screens");
  await open(page);
  await block(page, /Graph practice/).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy({ top: 260, behavior: "instant" }));
  const tuesday = await centre(calendar(page).locator(".cal-day").nth(1));
  const review = await centre(block(page, /Graph practice/));
  await drag(page, review, { x: tuesday.x, y: review.y });
  await expect(bar(page)).toContainText("Moved Graph practice");
  await expect.poll(async () => Math.abs((await centre(block(page, /Graph practice/))).x - tuesday.x)).toBeLessThan(20);
  await undo(page).click();
  await expect.poll(async () => Math.abs((await centre(block(page, /Graph practice/))).x - review.x)).toBeLessThan(2);

  const stats = await centre(block(page, /STAT 95/).last());
  await drag(page, stats, { x: tuesday.x, y: stats.y });
  await expect(bar(page)).toBeEmpty();
  expect(Math.abs((await centre(block(page, /STAT 95/).last())).x - stats.x)).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);

  await page.mouse.click(tuesday.x, review.y); // Tuesday, 3 PM or so.
  await expect(sheet(page).getByLabel("Day")).toHaveValue("2");
  await expect(sheet(page).getByLabel("Starts")).toHaveValue(/^9\d\d$/);
});

test("a class opens to its details, and its times can be changed", async ({ page }) => {
  await open(page);
  await block(page, /CS 146.*Data structures/).click();
  await expect(sheet(page).getByRole("heading", { name: "CS 146" })).toBeVisible();
  await expect(sheet(page)).toContainText("Elena Rivera");
  await expect(sheet(page).getByRole("button", { name: "Monday" })).toHaveAttribute("aria-pressed", "true");
  await sheet(page).getByRole("button", { name: "Monday" }).click();
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page).getByRole("alert")).toHaveText("Pick the days it meets.");
  await sheet(page).getByRole("button", { name: "Monday" }).click();
  await sheet(page).getByLabel("Starts").fill("08:00");
  await sheet(page).getByLabel("Ends").fill("09:15");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(bar(page)).toContainText("Saved CS 146");
  await expect(block(page, /CS 146.*9:15 AM|9:15 AM.*CS 146/)).toBeVisible();
  await undo(page).click();
  await expect(block(page, /CS 146.*11:15 AM|11:15 AM.*CS 146/)).toBeVisible();
});

test("the keyboard opens a class and gets its place back", async ({ page, isMobile }) => {
  test.skip(isMobile, "A keyboard");
  await open(page);
  const cs = block(page, /CS 146.*Data structures/);
  await cs.focus();
  await page.keyboard.press("Enter");
  await expect(sheet(page).getByRole("heading", { name: "CS 146" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cs).toBeFocused();
});

test("a phone opens on today, and tapping or swiping changes the day", async ({ page, isMobile }) => {
  test.skip(!isMobile, "One day at a time is for narrow screens");
  await open(page);
  const day = calendar(page).getByRole("heading", { level: 3 });
  await expect(day).toHaveText("Monday, October 19");
  await expect(calendar(page).getByRole("list", { name: "Schedule" }).getByRole("listitem").first()).toContainText("9:41 AM"); // Now, before the first class.
  await calendar(page).getByRole("button", { name: "Friday, October 23, 1 due" }).click();
  await expect(day).toHaveText("Friday, October 23");
  await expect(calendar(page).getByRole("list", { name: "Due" })).toContainText("Midterm 2");

  // A real finger, starting on the due work.
  const touch = await page.context().newCDPSession(page);
  async function swipe(by: { x?: number; y?: number }) {
    const box = (await calendar(page).locator(".cal-swipe").boundingBox())!;
    const from = { x: box.x + box.width / 2, y: box.y + 70 };
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 8; step++) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (by.x ?? 0) * step / 8, y: from.y + (by.y ?? 0) * step / 8 }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await swipe({ x: -140 });
  await expect(day).toHaveText("Saturday, October 24");
  await expect(sheet(page)).toHaveCount(0);
  await expect(calendar(page)).toContainText("Nothing on this day.");
  await swipe({ x: -140 });
  await swipe({ x: -140 });
  await expect(day).toHaveText("Monday, October 26"); // Past Sunday is the next week.
  await expect(heading(page)).toHaveText("Oct 26 – Nov 1");
  await swipe({ x: 30 });
  await expect(day).toHaveText("Monday, October 26"); // A nudge isn't a swipe.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a narrow window gets one day, a wide one the week", async ({ page, isMobile }) => {
  test.skip(isMobile, "Resizing is for laptops");
  await open(page);
  await expect(calendar(page).locator(".cal-week")).toBeVisible();
  await page.setViewportSize({ width: 620, height: 800 });
  await expect(calendar(page).locator(".cal-week")).toHaveCount(0);
  await expect(calendar(page).getByRole("group", { name: "Choose a day" })).toBeVisible();
});

test("a class without times is named, with a way to add them", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  await page.getByRole("button", { name: "Add class" }).click();
  await page.getByLabel(/course number/i).fill("CS 151");
  await page.getByLabel(/course name/i).fill("Object-oriented design");
  await page.getByRole("dialog").getByRole("button", { name: /^(Add|Save)/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("tab", { name: "Calendar" }).click();
  await expect(calendar(page)).toContainText("Not shown, because they have no class times: CS 151");
  await calendar(page).getByRole("button", { name: "CS 151" }).click();
  await sheet(page).getByRole("button", { name: "Monday" }).click();
  await sheet(page).getByLabel("Starts").fill("16:30");
  await sheet(page).getByLabel("Ends").fill("17:45");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(block(page, /CS 151.*Object-oriented design/)).toBeVisible();
  await expect(calendar(page)).not.toContainText("Not shown");
});
