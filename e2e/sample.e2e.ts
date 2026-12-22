import { expect, test } from "@playwright/test";

/**
 * The sample student is the same in every tool: the desktop's classes, assignments, grades and
 * week show up in Courses, the Calendar, Grades and Degree, and a change in one shows in the other.
 * The demo plays the visitor here; nothing leaves the browser.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
    localStorage.setItem("4pointo.tour.demo", JSON.stringify("done")); // The tour has its own tests.
  });
});

test("Courses, the Calendar, Grades and Degree show the desktop's student", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  const classes = page.getByRole("list").filter({ hasText: "CS 146" }).first();
  for (const code of ["CS 146", "CS 147", "MATH 129A", "STAT 95", "PHIL 134"]) await expect(classes).toContainText(code);
  await expect(page.getByRole("region", { name: "Assignments" })).toContainText("Graph problem set");
  await expect(page.getByRole("button", { name: "Import Canvas calendar" })).toHaveCount(0);

  await page.goto("/syllabus-tracker?tab=calendar");
  const calendar = page.getByRole("region", { name: "Calendar" });
  await expect(calendar.getByRole("button", { name: /CS 146.*Data structures & algorithms/ })).toHaveCount(1); // From the class list, once.
  await expect(calendar.getByRole("button", { name: /Graph practice · King Library/ })).toBeVisible();

  await page.goto("/gpa-calc");
  await expect(page.getByRole("region", { name: "Course grades" })).toContainText("CS 146");
  await page.getByRole("navigation", { name: "Grades views" }).getByRole("button", { name: "Calculator" }).click();
  await expect(page.getByRole("region", { name: "Grade calculator" })).toContainText("Data structures & algorithms");

  await page.goto("/course-planner");
  await expect(page.getByText("60 / 120 units (+15 in progress)")).toBeVisible();
});

test("ticking an assignment in Courses ticks it on the desktop", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  await page.getByRole("checkbox", { name: "Graph problem set" }).click(); // It saves, then moves to Completed.
  await page.getByText("Completed · 2").click();
  await expect(page.getByRole("checkbox", { name: "Graph problem set" })).toBeChecked();
  await page.goto("/");
  await expect(page.locator(".dashboard-grid .card-priorities")).not.toContainText("Graph problem set");
  await expect(page.locator(".daily-brief .sr-only")).toHaveText("2 things are due today, starting with Probability practice at 5 PM. CS 147 Midterm 2 is on Friday.");
});

test("Courses lists assignments by week as plain rows, with finished work folded away", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  const list = page.getByRole("region", { name: "Assignments" });
  for (const [week, title] of [["This week", "Midterm 2"], ["Next week", "Problem set 6"], ["Week of Nov 2", "Term paper draft"]]) {
    await expect(list.getByRole("heading", { name: new RegExp(`^${week}`) })).toBeVisible();
    await expect(list.getByRole("list", { name: week })).toContainText(title);
  }
  await expect(list.getByRole("heading", { name: /^Upcoming/ })).toHaveCount(0);
  const row = list.getByRole("listitem").filter({ hasText: "Midterm 2" });
  expect(await row.evaluate((el) => getComputedStyle(el).borderLeftWidth)).toBe("0px"); // A row, not a boxed card.

  const done = list.locator("details", { hasText: "Completed" });
  await expect(done.locator("summary")).toHaveText("Completed · 1");
  await expect(page.getByRole("checkbox", { name: "Ethics response" })).toBeHidden();
  await done.locator("summary").click();
  await expect(page.getByRole("checkbox", { name: "Ethics response" })).toBeChecked();
});

test("Degree groups fold to a line you open, with one catalog note per group", async ({ page }) => {
  await page.goto("/course-planner");
  const degree = page.getByRole("region", { name: "Degree progress" });
  const group = (name: string) => degree.locator("details").filter({ hasText: name });
  await expect(degree.getByText("Check manually")).toHaveCount(0);

  // Started groups open with what's left; one line says how many parts need the catalog.
  await expect(group("Major Preparation")).toHaveAttribute("open", "");
  await expect(group("Major Preparation")).toContainText("1 of these needs checking in the SJSU catalog.");
  await expect(group("Major Requirements")).toContainText("5 of these need checking in the SJSU catalog.");

  // The rest is one line until opened.
  const electives = group("University Electives");
  await expect(electives).not.toHaveAttribute("open");
  await expect(electives.getByText("Check this requirement in the SJSU catalog.")).toBeHidden();
  await electives.locator("summary").click();
  await expect(electives.getByText("Check this requirement in the SJSU catalog.")).toBeVisible();
});

test("Calendar events are a soft tint with a coloured edge, in the page's ink", async ({ page }) => {
  await page.goto("/syllabus-tracker?tab=calendar");
  const event = page.locator(".rbc-event, .cal-block").filter({ hasText: "CS 146" }).first();
  await expect(event).toBeVisible();
  const look = await event.evaluate((el) => {
    const probe = document.createElement("span");
    el.parentElement!.append(probe);
    probe.style.color = "var(--foreground)";
    const ink = getComputedStyle(probe).color;
    probe.remove();
    const style = getComputedStyle(el);
    return { edge: style.borderLeftWidth, inkMatches: style.color === ink };
  });
  expect(look).toEqual({ edge: "3px", inkMatches: true });
});
