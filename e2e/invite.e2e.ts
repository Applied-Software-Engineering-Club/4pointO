import { expect, test } from "@playwright/test";

/** A classmate's invite link: what it shows, the preview chat apps see, and the class it keeps for after sign-in. */
const link = "/join?class=cs146&name=Data+Structures+and+Algorithms&prof=Elena+Rivera&days=MW&time=1000-1115";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
  });
});

test("an invite shows the class, and keeps it for after sign-in", async ({ page }) => {
  await page.goto(link);
  const card = page.locator(".join-card");
  await expect(card.getByRole("heading", { level: 1 })).toHaveText("CS 146");
  await expect(card).toContainText("A classmate shared a class");
  await expect(card).toContainText("Data Structures and Algorithms");
  await expect(card.locator(".join-facts li")).toHaveText(["Prof. Elena Rivera", "Mon, Wed · 10:00–11:15 AM"]);
  await expect(page).toHaveTitle("CS 146 · Data Structures and Algorithms on 4pointO");

  await card.getByRole("button", { name: "Look around first" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("4pointo.pending-class") ?? "null"))).toEqual({
    code: "CS 146", title: "Data Structures and Algorithms", professor: "Elena Rivera", days: [0, 2], start: "10:00", end: "11:15",
  });
});

test("chat apps get a title, a description and a picture of the class", async ({ page, request }) => {
  await page.goto(link);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "CS 146 · Data Structures and Algorithms on 4pointO");
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /A classmate shared CS 146/);
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toMatch(/^http:\/\/(localhost|127\.0\.0\.1):\d+\/join\/image\?class=CS\+146&/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  const response = await request.get(image!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
});

test("times that don't make sense are left off, and a link without a class says so", async ({ page }) => {
  await page.goto("/join?class=stat95&days=MW&time=1200-1100");
  await expect(page.locator(".join-card h1")).toHaveText("STAT 95");
  await expect(page.locator(".join-facts")).toHaveCount(0);
  await page.goto("/join?name=Something");
  await expect(page.getByRole("heading", { name: "This link is missing its class" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open 4pointO" })).toHaveAttribute("href", "/");
});

test("a first visit through an invite opens the class at once, without the loading animation", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem("4pointo.booted")); // A new tab, never shown the splash.
  await page.goto(link);
  expect(await page.locator(".boot-splash").isVisible()).toBe(false); // Checked once, not waited out.
  await expect(page.locator(".join-card").getByRole("heading", { level: 1 })).toBeInViewport();
});
