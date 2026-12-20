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
  // Academic: grades, finals, classes, degree and professors.
  for (const id of ["gpa", "finals", "courses", "degree", "professor"]) await expect(card(page, id)).toBeVisible();

  await tab(page, "Personal").click();
  await expect(page).toHaveURL(/\?view=personal$/);
  await expect(page.locator(".dashboard-grid .dashboard-card")).toHaveCount(2);

  await tab(page, "Overview").click();
  await expect(page).toHaveURL(/\/$/);
  // Overview is today: the next class, what to start, what's due, and the day's schedule.
  for (const id of ["next", "priorities", "assignments", "calendar"]) await expect(card(page, id)).toBeVisible();
  for (const id of ["finals", "gpa", "professor", "degree", "courses", "focus", "notes"]) await expect(card(page, id)).toHaveCount(0);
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

  const calendar = toolbox.getByRole("switch", { name: "Show Calendar" });
  await calendar.uncheck();
  await expect(card(page, "calendar")).toHaveCount(0);
  await calendar.check();
  await expect(card(page, "calendar")).toBeVisible();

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
  await expect(weeks.getByRole("heading")).toHaveText("Week of Dec 14 · Busiest");
  // Plain words, not an all-caps label with a chip.
  expect(await weeks.getByRole("heading").evaluate((el) => [getComputedStyle(el).textTransform, getComputedStyle(el.querySelector(".weeks-flag")!).backgroundColor])).toEqual(["none", "rgba(0, 0, 0, 0)"]);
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
  await expect(card(page, "assignments").getByRole("listitem").filter({ hasText: "Graph problem set" }).locator(".status-chip")).toHaveText("Today");
  await expect(card(page, "priorities").getByRole("listitem").filter({ hasText: "Probability practice" })).toContainText("Due in 7 hr");
});

test("assignments leaves out what do next already shows, and says so", async ({ page }) => {
  const list = card(page, "assignments");
  for (const title of ["Probability practice", "Cache simulator", "Midterm 2"]) await expect(list.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
  await expect(list).toContainText("3 more are in Do next");
  await expect(list.getByRole("button", { name: /Upcoming/ })).toContainText("14");

  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("region", { name: "Customize" }).getByRole("switch", { name: "Show Do next" }).uncheck();
  await expect(list.getByRole("listitem").filter({ hasText: "Probability practice" })).toHaveCount(1);
  await expect(list).not.toContainText("in Do next");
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

test("every tab bar uses the one tab style", async ({ page }) => {
  test.slow(); // Opens four pages.
  const bars: [string, string][] = [
    ["/", 'nav[aria-label="Workspace"]'],
    ["/", '[aria-label="Assignment view"]'],
    ["/?view=academic", ".finals-courses"],
    ["/syllabus-tracker", '[aria-label="Courses views"]'],
    ["/gpa-calc", '[aria-label="Grades views"]'],
    ["/course-planner", '[aria-label="Degree views"]'],
  ];
  for (const [url, selector] of bars) {
    await page.goto(url);
    const bar = page.locator(selector);
    await expect(bar).toHaveClass(/\btabs\b/);
    // The current tab is underlined in the accent; the others aren't underlined at all. Away from
    // the day wallpaper the header's ink fades in after load, so this waits for it to settle.
    const underlines = () => bar.evaluate((el) => {
      const probe = document.createElement("span");
      document.body.append(probe);
      // In the header the tabs sit on the wallpaper, so they use the wallpaper's ink instead.
      probe.style.color = el.matches(".workspace-tabs") ? "var(--on-wall)" : "var(--accent)";
      const accent = getComputedStyle(probe).color;
      probe.remove();
      const items = [...el.querySelectorAll<HTMLElement>(":scope > a, :scope > button")];
      const isCurrent = (item: HTMLElement) => item.matches('[aria-current], [aria-selected="true"], [aria-pressed="true"]');
      const line = (item: HTMLElement) => getComputedStyle(item).borderBottomColor;
      const current = items.filter(isCurrent).map(line);
      const others = items.filter((item) => !isCurrent(item)).map(line);
      return { current: current.length === 1 && current[0] === accent ? "accent" : `${current} vs ${accent}`, others: [...new Set(others)] };
    });
    await expect.poll(underlines, { message: url }).toEqual({ current: "accent", others: ["rgba(0, 0, 0, 0)"] });
  }
});

test("every tool has the window frame and the same header", async ({ page }) => {
  test.slow(); // Opens three pages.
  for (const [url, title] of [["/syllabus-tracker", "Courses"], ["/gpa-calc", "Grades"], ["/course-planner", "Degree"]]) {
    await page.goto(url);
    await expect(page.getByRole("link", { name: "Close and return to your desktop" }), url).toBeVisible();
    await expect(page.locator(".tool-header h1"), url).toHaveText(title);
    await expect(page.locator(".tool-header p"), url).not.toBeEmpty();
    await expect(page.getByRole("heading", { level: 1 }), url).toHaveCount(1);
  }
});

test("the shared look keeps page titles, the focus timer and switches the right shape", async ({ page, isMobile }) => {
  // Pages outside the tools keep a full-size title.
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toHaveCSS("font-size", "28px");
  // The focus timer keeps its size on the desktop.
  if (!isMobile) {
    await page.goto("/?view=personal");
    await expect(page.locator(".timer-value").first()).toHaveCSS("font-size", "25px");
  }
  // Switches are a full pill, like their round knob.
  await page.goto("/");
  await page.getByRole("button", { name: "Customize" }).click();
  await expect(page.locator(".toggle").first()).toHaveCSS("border-radius", "999px");
});

test("every widget is its own card, and colour only marks meaning", async ({ page }) => {
  // Columns are only a way to line cards up: no panel drawn around them.
  const column = page.locator(".dashboard-grid .widget-column").first();
  expect(await column.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  // The next class is a plain card like the rest, not a blue one, with its own edge and shadow.
  const next = card(page, "next"), below = card(page, "priorities");
  await expect(next).toHaveCSS("border-top-width", "1px");
  expect(await next.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await next.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
  // Room between cards in a column, not a hairline.
  const [a, b] = [await next.boundingBox(), await below.boundingBox()];
  expect(b!.y - (a!.y + a!.height)).toBeGreaterThanOrEqual(14);
});

test("a picked-up widget lifts out solid and leaves an outlined gap where it will land", async ({ page, isMobile }) => {
  test.skip(isMobile, "Dragging by the grabber is a pointer feature.");
  const next = card(page, "next");
  await next.hover();
  const box = (await next.getByRole("button", { name: "Move Upcoming class" }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 90, { steps: 8 });
  const lifted = page.locator(".widget-overlay .widget-lifted");
  await expect(lifted).toBeVisible();
  expect(await lifted.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await expect(lifted).toContainText("Data structures & algorithms");
  // The copy is only a picture: no duplicate ids, nothing to tab into.
  await expect(page.locator(".widget-overlay [id]")).toHaveCount(0);
  await expect(next).toHaveClass(/widget-placeholder/);
  await expect(next.locator(".widget-body")).toHaveCSS("visibility", "hidden");
  await page.mouse.up();
  await expect(page.locator(".widget-overlay")).toHaveCount(0);
  await expect(next).not.toHaveClass(/widget-placeholder/);
  await expect(next.locator(".widget-body")).toHaveCSS("visibility", "visible");
});

test("switching views slides the underline over and brings cards in one after another", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Academic" }).click();
  const motion = await page.evaluate(() => ({
    slider: Boolean(document.querySelector(".workspace-tabs .tab-slider")),
    delays: [...document.querySelectorAll(".dashboard-grid .dashboard-card")].flatMap((el) => el.getAnimations().filter((a) => a.id === "workspace-slide").map((a) => Number(a.effect?.getTiming().delay))),
  }));
  expect(motion.slider).toBe(true);
  expect(motion.delays.length).toBeGreaterThan(2);
  expect(new Set(motion.delays).size).toBe(motion.delays.length);
  // Once it settles, the tab's own underline is back and the slider is gone.
  await expect(page.locator(".workspace-tabs .tab-slider")).toHaveCount(0);
  await expect(page.locator(".workspace-tabs")).not.toHaveClass(/is-sliding/);
});

test("a tool opens out of the dock icon that was tapped", async ({ page }) => {
  const icon = page.getByRole("navigation", { name: "Apps" }).getByRole("link", { name: /^Grades/ });
  const box = (await icon.boundingBox())!;
  await icon.click();
  await expect(page).toHaveURL(/gpa-calc/);
  const origin = await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue("--open-x")));
  const width = page.viewportSize()!.width;
  expect(Math.abs(origin - ((box.x + box.width / 2) / width) * 100)).toBeLessThan(1);
});

test("widgets explain themselves in a line, not an i", async ({ page }) => {
  await expect(card(page, "priorities")).toContainText("Late work first, then by due date.");
  await page.goto("/?view=academic");
  await expect(card(page, "finals")).toContainText("Assumes your grade so far covers everything but the final.");
  await expect(page.locator(".info-tip")).toHaveCount(0);
});
