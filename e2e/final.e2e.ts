import { expect, test } from "@playwright/test";

/** Sharing "what I need on my final": the window in Finals, the picture, and the page a friend opens. */
const link = "/final?need=72&for=A&class=CS+146";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
    localStorage.setItem("4pointo.tour.demo", JSON.stringify("done"));
  });
});

test("a friend sees the result, then works out their own", async ({ page }) => {
  await page.goto(link);
  const card = page.locator(".final-card");
  await expect(card.getByRole("heading", { level: 1 })).toHaveText("72% for an A in CS 146");
  await expect(card.locator(".finals-answer")).toHaveText("");
  await card.getByLabel("Your grade now").fill("90");
  await card.getByLabel("The final is worth").fill("30");
  await card.getByLabel("Grade you want").selectOption("A-");
  await expect(card.locator(".finals-answer")).toHaveText("90%needed on the final for an A-");
  await card.getByLabel("Grade you want").selectOption("D");
  await expect(card.locator(".finals-answer")).toContainText("You keep a D even with a 0");
  await card.getByLabel("The final is worth").fill("0");
  await expect(card.locator(".finals-answer")).toHaveText("");
  await expect(page).toHaveURL(new RegExp(`${link.replace(/[?+]/g, "\\$&")}$`)); // What they type never reaches the address.
  await expect(card.getByRole("button", { name: "Sign up" })).toBeVisible();
});

test("without a real result, the page is just the calculator", async ({ page }) => {
  for (const path of ["/final", "/final?need=900&for=A", "/final?need=72&for=Pizza"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you need on your final?");
  }
});

test("chat apps get a title and a picture, and there's a tall one to post", async ({ page, request }) => {
  await page.goto(link);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "I need 72% on my final for an A in CS 146");
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toMatch(/^http:\/\/(localhost|127\.0\.0\.1):\d+\/final\/image\?need=72&for=A&class=CS\+146$/);
  for (const [url, width, height] of [[image!, 1200, 630], [`${image}&shape=tall`, 1080, 1350]] as const) {
    const response = await request.get(url);
    expect(response.headers()["content-type"]).toBe("image/png");
    const png = await response.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
  }
});

test("Finals shares a link and a picture, and names the class only when asked", async ({ page }) => {
  await page.addInitScript(() => {
    const kept = window as Window & { copied?: string };
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "canShare", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => { kept.copied = text; } } });
  });
  const copied = () => page.evaluate(() => (window as Window & { copied?: string }).copied);
  await page.goto("/?view=academic");
  const finals = page.locator(".card-finals");
  const need = (await finals.locator(".finals-answer strong").innerText()).replace("%", "");
  const code = await finals.locator(".finals-courses [aria-pressed=true]").innerText();
  await finals.getByRole("button", { name: "Share" }).click();

  const sheet = page.getByRole("dialog", { name: "Share your result" });
  await expect(sheet.getByRole("img")).toHaveAttribute("alt", new RegExp(`${need}% for an? [A-D][+-]?\\.$`));
  await sheet.getByRole("button", { name: "Share link" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Link copied. Paste it in a chat.");
  expect(await copied()).toMatch(new RegExp(`/final\\?need=${need}&for=[A-D][^&]*$`));

  await sheet.getByRole("switch", { name: /Show the class/ }).check();
  await expect(sheet).toContainText("a classmate who knows what the final is worth could work it out");
  await expect(sheet.getByRole("img")).toHaveAttribute("alt", new RegExp(`in ${code}\\.$`));
  await sheet.getByRole("button", { name: "Share link" }).click();
  await expect.poll(copied).toContain(`&class=${code.replace(" ", "+")}`);

  const download = page.waitForEvent("download");
  await sheet.getByRole("button", { name: "Save picture" }).click();
  expect((await download).suggestedFilename()).toBe("my-final.png");
});
