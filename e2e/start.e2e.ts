import { expect, test, type Page } from "@playwright/test";

/**
 * A new student's first minute: Canvas link, their classes, done. In the demo, the empty desktop
 * plays the new account, and Canvas answers with the sample student's classes.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
    localStorage.setItem("4pointo.tour.demo", JSON.stringify("done")); // The tour has its own tests.
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/\d+ classes?, \d+ assignments? today/);
  await page.getByRole("button", { name: "Explore empty states" }).click();
});

const setup = (page: Page) => page.locator(".setup-card");
const feed = "https://sjsu.instructure.com/feeds/calendars/user_abcdefgh12345678.ics";

test("a link that isn't from Canvas is explained, and a real one lists the classes to pick", async ({ page }) => {
  await expect(setup(page).getByRole("heading", { name: "Bring in your classes from Canvas" })).toBeVisible();
  const link = setup(page).getByRole("textbox", { name: "Canvas calendar feed link" });
  await link.fill("https://sjsu.instructure.com/courses/1");
  await setup(page).getByRole("button", { name: "Continue" }).click();
  await expect(setup(page).getByRole("alert")).toContainText("Calendar Feed");

  await link.fill(feed);
  await link.press("Enter");
  await expect(setup(page).getByRole("heading", { name: "Pick your classes" })).toBeFocused();
  await expect(setup(page).getByRole("checkbox", { name: /CS 146/ })).toBeChecked();
  // Not a class: left unchecked until the student says otherwise.
  await expect(setup(page).getByRole("checkbox", { name: /SJSU Library/ })).not.toBeChecked();
});

async function pickClasses(page: Page) {
  await setup(page).getByRole("textbox", { name: "Canvas calendar feed link" }).fill(feed);
  await setup(page).getByRole("button", { name: "Continue" }).click();
  await setup(page).getByRole("checkbox", { name: /STAT 95/ }).uncheck();
  await setup(page).getByRole("button", { name: "Add classes" }).click();
  await expect(setup(page).getByRole("heading", { name: "When do your classes meet?" })).toBeFocused();
}
const classTimes = (page: Page, code: string) => setup(page).getByRole("group", { name: new RegExp(`^${code}`) });

test("picking classes and their times finishes setup, and the desktop fills in", async ({ page }) => {
  await pickClasses(page);
  const algorithms = classTimes(page, "CS 146");
  await algorithms.getByRole("button", { name: "Monday" }).click();
  await algorithms.getByRole("button", { name: "Wednesday" }).click();
  await expect(algorithms.getByRole("button", { name: "Monday" })).toHaveAttribute("aria-pressed", "true");
  await algorithms.getByLabel("Starts").fill("10:30");
  await algorithms.getByLabel("Ends").fill("11:45");

  // Half filled in: said plainly, next to the class, and nothing is saved yet.
  const architecture = classTimes(page, "CS 147");
  await architecture.getByRole("button", { name: "Tuesday" }).click();
  await setup(page).getByRole("button", { name: "Save times" }).click();
  await expect(setup(page).getByRole("alert")).toHaveText("Check the times for CS 147.");
  await expect(architecture).toContainText("Add when it starts and ends.");
  await architecture.getByLabel("Starts").fill("12:00");
  await expect(architecture).not.toContainText("Add when it starts and ends.");
  await architecture.getByLabel("Ends").fill("13:15");

  await setup(page).getByRole("button", { name: "Save times" }).click();
  await expect(setup(page).getByRole("status")).toHaveText("4 classes and 26 assignments from Canvas. New assignments come in on their own.");
  await setup(page).getByRole("button", { name: "Show my desktop" }).click();
  await expect(setup(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/\d+ classes?, \d+ assignments? today/);
});

test("class times can be skipped, and an end before the start is caught", async ({ page }) => {
  await pickClasses(page);
  const algebra = classTimes(page, "MATH 129A");
  await algebra.getByRole("button", { name: "Friday" }).click();
  await algebra.getByLabel("Starts").fill("14:00");
  await algebra.getByLabel("Ends").fill("13:00");
  await setup(page).getByRole("button", { name: "Save times" }).click();
  await expect(algebra).toContainText("It has to end after it starts.");
  await setup(page).getByRole("button", { name: "Skip" }).click();
  await expect(setup(page).getByRole("heading", { name: "You're set" })).toBeFocused();
});

test("Back returns to the link, and setup can be skipped", async ({ page }) => {
  await setup(page).getByRole("textbox", { name: "Canvas calendar feed link" }).fill(feed);
  await setup(page).getByRole("button", { name: "Continue" }).click();
  await setup(page).getByRole("button", { name: "Back" }).click();
  await expect(setup(page).getByRole("textbox", { name: "Canvas calendar feed link" })).toHaveValue(feed);
  await setup(page).getByRole("button", { name: "Skip for now" }).click();
  await expect(setup(page)).toHaveCount(0);
});

test("students without Canvas can add classes themselves", async ({ page }) => {
  await expect(setup(page).getByRole("link", { name: "Add classes yourself" })).toHaveAttribute("href", "/syllabus-tracker");
});

test.describe("morning reminders", () => {
  async function finishSetup(page: Page) {
    await pickClasses(page);
    await setup(page).getByRole("button", { name: "Skip" }).click();
    await expect(setup(page).getByRole("heading", { name: "You're set" })).toBeVisible();
  }

  test("the end of setup offers them, and the demo shows what one looks like", async ({ page }) => {
    await page.addInitScript(() => {
      // Test Chromium answers "denied" whatever it's told, so stand in for the browser's question.
      Object.defineProperty(Notification, "permission", { get: () => "default" });
      Notification.requestPermission = async () => "granted";
      // Keeps what would have been shown, instead of a real notification on the test machine.
      ServiceWorkerRegistration.prototype.showNotification = async function (title: string, options?: NotificationOptions) {
        (window as Window & { shown?: { title: string; body?: string } }).shown = { title, body: options?.body };
      };
    });
    await page.reload();
    await page.getByRole("button", { name: "Explore empty states" }).click();
    await finishSetup(page);
    await expect(setup(page)).toContainText("Get a reminder each morning");
    await setup(page).getByRole("button", { name: "Remind me" }).click();
    await expect(setup(page).getByRole("status").filter({ hasText: "Reminders are on." })).toBeVisible();
    const shown = await page.evaluate(() => (window as Window & { shown?: { title: string; body?: string } }).shown);
    expect(shown?.title).toBe("3 due today");
    expect(shown?.body).toContain("Midterm 2 is on Friday");
  });

  test("on an iPhone outside the Home Screen, it says how to get them", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1" });
      // Safari has no push for websites until they're added to the Home Screen.
      delete (window as { PushManager?: unknown }).PushManager;
    });
    await page.reload();
    await page.getByRole("button", { name: "Explore empty states" }).click();
    await finishSetup(page);
    await expect(setup(page)).toContainText("Add 4pointO to your Home Screen first");
    await expect(setup(page).getByRole("button", { name: "Remind me" })).toHaveCount(0);
  });

  test("when notifications are blocked, it says where to turn them back on", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Notification, "permission", { get: () => "denied" }));
    await page.reload();
    await page.getByRole("button", { name: "Explore empty states" }).click();
    await finishSetup(page);
    await expect(setup(page)).toContainText("Notifications are off for 4pointO.");
  });
});
