import { expect, test, type Page } from "@playwright/test";

/**
 * 4pointO as an installed app: what browsers need to install it, the install offer, the iPhone
 * steps, the installed app's badge, and what happens with no connection.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
  });
});

async function openDesktop(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
}
/** A returning student: the install offer is never made on a first visit. */
const returning = () => localStorage.setItem("4pointo.visits", "3");
/** Stands in for Chrome's install prompt, which a test browser never offers on its own. */
function fakeInstallPrompt() {
  window.addEventListener("DOMContentLoaded", () => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => { (window as Window & { prompted?: boolean }).prompted = true; },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(event);
  });
}
const installCard = (page: Page) => page.getByRole("region", { name: "Install 4pointO" });
const palette = (page: Page) => page.getByRole("dialog", { name: "Search apps and pages" });

test.describe("installing", () => {
  test("Chrome finds everything it needs to install the app", async ({ page }) => {
    await openDesktop(page);
    const cdp = await page.context().newCDPSession(page);
    await expect.poll(async () => (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  });

  test("every picture and shortcut in the manifest loads", async ({ request }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    const pictures: { src: string }[] = [...manifest.icons, ...manifest.screenshots, ...manifest.shortcuts.flatMap((shortcut: { icons: { src: string }[] }) => shortcut.icons)];
    for (const { src } of pictures) {
      const response = await request.get(src);
      expect(response.status(), src).toBe(200);
      expect(response.headers()["content-type"], src).toMatch(/^image\//);
    }
    // The page itself, not its scripts: loading four pages in full can outlast the test on a cold dev server.
    for (const { url } of manifest.shortcuts) expect((await request.get(url)).status(), url).toBe(200);
  });

  test("the status bar takes the color of the sky", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("4pointo.wallpaper", JSON.stringify("night")));
    await openDesktop(page);
    // After React has hydrated <head>, there is still just the one tag, in the night sky's color.
    await page.waitForLoadState("networkidle");
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#111522");
  });

  test("a first visit isn't interrupted, but search can still install the app", async ({ page }) => {
    await page.addInitScript(fakeInstallPrompt);
    await openDesktop(page);
    await page.waitForTimeout(5000);
    await expect(installCard(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Search apps and pages" }).click();
    await palette(page).getByRole("combobox").fill("install");
    await palette(page).getByRole("option", { name: /Install 4pointO/ }).click();
    await expect.poll(() => page.evaluate(() => (window as Window & { prompted?: boolean }).prompted)).toBe(true);
  });

  test("a returning student is offered the app and can install it", async ({ page }) => {
    await page.addInitScript(returning);
    await page.addInitScript(fakeInstallPrompt);
    await openDesktop(page);
    await expect(installCard(page)).toBeVisible();
    await installCard(page).getByRole("button", { name: "Install" }).click();
    await expect.poll(() => page.evaluate(() => (window as Window & { prompted?: boolean }).prompted)).toBe(true);
    await expect(installCard(page)).toHaveCount(0);
  });

  test("Not now puts the offer away, and it stays away", async ({ page }) => {
    await page.addInitScript(returning);
    await page.addInitScript(fakeInstallPrompt);
    await openDesktop(page);
    await installCard(page).getByRole("button", { name: "Not now" }).click();
    await expect(installCard(page)).toHaveCount(0);
    await page.reload();
    await page.waitForTimeout(5000);
    await expect(installCard(page)).toHaveCount(0);
  });
});

test.describe("on an iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1" });

  test("the offer shows the Share steps instead of an Install button", async ({ page }) => {
    await page.addInitScript(returning);
    await openDesktop(page);
    await expect(installCard(page)).toContainText("Add 4pointO to your Home Screen");
    await expect(installCard(page)).toContainText("then Add to Home Screen");
    await expect(installCard(page).getByRole("button", { name: "Install" })).toHaveCount(0);
    await installCard(page).getByRole("button", { name: "Got it" }).click();
    await expect(installCard(page)).toHaveCount(0);
  });

  test("search brings the steps back", async ({ page }) => {
    await openDesktop(page);
    await page.getByRole("button", { name: "Search apps and pages" }).click();
    await palette(page).getByRole("combobox").fill("home screen");
    await palette(page).getByRole("option", { name: /Add 4pointO to your Home Screen/ }).click();
    await expect(installCard(page)).toContainText("Tap Share");
  });
});

test.describe("once installed", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      // Opened from the home screen, and a place to see what the icon badge was set to.
      const realMatchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query: string) => query.includes("display-mode: standalone")
        ? { matches: true, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } as MediaQueryList
        : realMatchMedia(query);
      const badge = (count: number) => { (window as Window & { badge?: number }).badge = count; return Promise.resolve(); };
      Object.defineProperty(navigator, "setAppBadge", { value: (count = 0) => badge(count) });
      Object.defineProperty(navigator, "clearAppBadge", { value: () => badge(0) });
      localStorage.setItem("4pointo.visits", "3");
    });
    await page.addInitScript(fakeInstallPrompt);
  });

  test("the icon shows how much is due today, and nothing offers to install again", async ({ page }) => {
    await openDesktop(page);
    // The sample student has three things due today.
    await expect.poll(() => page.evaluate(() => (window as Window & { badge?: number }).badge)).toBe(3);
    await card(page, "priorities").getByRole("checkbox", { name: "Mark Probability practice complete" }).click();
    await expect.poll(() => page.evaluate(() => (window as Window & { badge?: number }).badge)).toBe(2);

    await page.waitForTimeout(4500);
    await expect(installCard(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Search apps and pages" }).click();
    await palette(page).getByRole("combobox").fill("install");
    await expect(palette(page).getByRole("option")).toHaveCount(0);
  });
});

const card = (page: Page, id: string) => page.locator(`.dashboard-grid .card-${id}`);

test.describe("without a connection", () => {
  test("the app says so while open, and says when it's back", async ({ page, context }) => {
    await openDesktop(page);
    await context.setOffline(true);
    await expect(page.getByRole("status").filter({ hasText: "You're offline." })).toBeVisible();
    await context.setOffline(false);
    const back = page.getByRole("status").filter({ hasText: "Back online" });
    await expect(back).toBeVisible();
    await expect(back).toBeHidden({ timeout: 6000 });
  });

  test("opening it with no connection shows the offline page, which reopens the app once back", async ({ page, context }) => {
    await openDesktop(page);
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Still offline.")).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
  });

  test("pages are never kept on the device, only the app's own files", async ({ page }) => {
    await openDesktop(page);
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Academic", exact: true }).click();
    const stored = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
      return urls;
    });
    expect(stored).toContain("/offline.html");
    expect(stored.filter((path) => !/^\/(offline\.html|icons\/|_next\/static\/|fonts\/)/.test(path))).toEqual([]);
  });
});
