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
  await expect(page.getByText("Algorithms · MacQuarrie 225")).toBeVisible();

  await page.goto("/gpa-calc");
  await expect(page.getByRole("region", { name: "Course grades" })).toContainText("CS 146");
  await page.getByRole("navigation", { name: "Grades views" }).getByRole("button", { name: "Calculator" }).click();
  await expect(page.getByRole("region", { name: "Grade calculator" })).toContainText("Data structures & algorithms");

  await page.goto("/course-planner");
  await expect(page.getByText("60 / 120 units (+15 in progress)")).toBeVisible();
});

test("ticking an assignment in Courses ticks it on the desktop", async ({ page }) => {
  await page.goto("/syllabus-tracker");
  await page.getByRole("checkbox", { name: "Graph problem set" }).click(); // It saves, then ticks.
  await expect(page.getByRole("checkbox", { name: "Graph problem set" })).toBeChecked();
  await page.goto("/");
  await expect(page.locator(".dashboard-grid .card-priorities")).not.toContainText("Graph problem set");
  await expect(page.locator(".daily-brief .sr-only")).toHaveText("2 things are due today, starting with Probability practice at 5 PM. CS 147 Midterm 2 is on Friday.");
});
