import { expect, test, type Page } from "@playwright/test";

/**
 * Bringing grades in without typing, in the demo: this semester's from Canvas (pasted text or a
 * screenshot read on the device) and past semesters' from a transcript. The sample student has
 * CS 146 (A-, 91%) and four other Fall 2026 classes.
 */
test.beforeEach(async ({ page }) => {
  // Fall 2026, so Canvas's grades land in the sample's semester.
  await page.clock.setFixedTime(new Date("2026-10-19T12:00:00-07:00"));
  await page.addInitScript(() => {
    sessionStorage.setItem("4pointo.booted", "1");
    sessionStorage.setItem("4pointo.locked", "1");
    localStorage.setItem("4pointo.tour.demo", JSON.stringify("done")); // The tour has its own tests.
  });
});

const sheet = (page: Page) => page.getByRole("dialog", { name: /Bring in grades|Check your grades/ });
const canvasText = "CS 146 Data Structures\t96.5%\nCMPE 131 Software Engineering\t88%";

async function openSheet(page: Page) {
  await page.goto("/gpa-calc");
  await page.getByRole("button", { name: "Bring in grades" }).click();
  await expect(sheet(page).getByRole("heading", { name: "Bring in grades" })).toBeVisible();
}
async function pasteCanvas(page: Page) {
  await sheet(page).getByRole("textbox", { name: "Or paste the page's text" }).fill(canvasText);
  await sheet(page).getByRole("button", { name: "Read text" }).click();
  await expect(sheet(page).getByRole("heading", { name: "Check your grades" })).toBeFocused();
}
const row = (page: Page, code: string) => sheet(page).getByRole("row").filter({ hasText: code });

test("pasting Canvas's Grades page updates a class and adds a new one", async ({ page }) => {
  await openSheet(page);
  await pasteCanvas(page);
  await expect(row(page, "CS 146")).toContainText("A- · 91% → A · 96.5%");
  await expect(row(page, "CMPE 131")).toContainText("New");
  await expect(row(page, "CMPE 131").getByRole("combobox", { name: "Letter for CMPE 131" })).toHaveValue("B+");
  await expect(row(page, "CMPE 131")).toContainText("estimated");
  await expect(row(page, "CMPE 131")).toContainText("check this");

  await sheet(page).getByRole("button", { name: "Save 2 classes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Added 1 class and updated 1 grade." })).toBeVisible();
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByText("CMPE 131").first()).toBeVisible();
});

test("an unticked class stays out of the save", async ({ page }) => {
  await openSheet(page);
  await pasteCanvas(page);
  await row(page, "CMPE 131").getByRole("checkbox").uncheck();
  await sheet(page).getByRole("button", { name: "Save 1 class" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Updated 1 grade." })).toBeVisible();
  await expect(page.getByText("CMPE 131")).toHaveCount(0);
});

test("units outside 0.5 to 6 are caught before saving, with the class named", async ({ page }) => {
  await openSheet(page);
  await pasteCanvas(page);
  await row(page, "CMPE 131").getByRole("spinbutton", { name: "Units for CMPE 131" }).fill("9");
  await sheet(page).getByRole("button", { name: "Save 2 classes" }).click();
  await expect(sheet(page).getByRole("alert")).toHaveText("Units for CMPE 131 need to be between 0.5 and 6.");
  await expect(sheet(page).getByRole("heading", { name: "Check your grades" })).toBeVisible();
});

test("a screenshot of Canvas is read on this device", async ({ page, context }) => {
  // A stand-in for Canvas's Grades page, photographed.
  const canvas = await context.newPage();
  await canvas.setContent(`<table style="font: 18px Arial; border-spacing: 40px 14px"><tr><th align=left>Course</th><th>Grade</th></tr>
    <tr><td>CS 146 Data Structures</td><td>96.5%</td></tr><tr><td>CMPE 131 Software Engineering</td><td>88%</td></tr></table>`);
  const picture = await canvas.locator("table").screenshot();
  await canvas.close();

  const uploads: string[] = [];
  page.on("request", (request) => { if ((request.postDataBuffer()?.length ?? 0) > 50_000) uploads.push(request.url()); });
  await openSheet(page);
  await sheet(page).getByLabel("Choose screenshot").setInputFiles({ name: "grades.png", mimeType: "image/png", buffer: picture });
  await expect(sheet(page).getByRole("heading", { name: "Check your grades" })).toBeVisible({ timeout: 45_000 });
  await expect(row(page, "CS 146").getByRole("spinbutton", { name: "Percent for CS 146" })).toHaveValue("96.5");
  await expect(row(page, "CMPE 131").getByRole("spinbutton", { name: "Percent for CMPE 131" })).toHaveValue("88");
  expect(uploads).toEqual([]);
});

test("a transcript fills in past semesters", async ({ page }) => {
  const course = { title: "", points: "", attemptedUnits: "", gpaUnits: "", earnedUnits: "", season: "Spring", year: "2025" };
  await page.route("**/api/parse-transcript", (route) => route.fulfill({ json: { courses: [
    { ...course, code: "CS 46A", letterGrade: "B", units: "4" },
    { ...course, code: "KIN 1", letterGrade: "P", units: "1" },
  ] } }));
  await openSheet(page);
  await sheet(page).getByLabel("Choose PDF").setInputFiles({ name: "transcript.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await expect(sheet(page).getByRole("heading", { name: "Check your grades" })).toBeFocused();
  await expect(row(page, "CS 46A")).toContainText("Spring 2025");
  await expect(row(page, "KIN 1")).toContainText("Not counted in GPA");
  await sheet(page).getByRole("button", { name: "Save 1 class" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Added 1 class." })).toBeVisible();
  // With a past semester in, the overall GPA shows beside this semester's.
  await expect(page.getByRole("region", { name: "Course grades" }).locator(".gpa-stat").nth(1)).toContainText("Overall GPA");
});

test("one semester's GPA is one plain number, not two coloured blocks", async ({ page }) => {
  await page.goto("/gpa-calc");
  const stats = page.getByRole("region", { name: "Course grades" }).locator(".gpa-stat");
  await expect(stats).toHaveCount(1);
  await expect(stats).toContainText("Fall 2026 GPA");
  expect(await stats.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
});

test("What if compares plain numbers too, not coloured blocks", async ({ page }) => {
  await page.goto("/gpa-calc");
  await page.getByRole("navigation", { name: "Grades views" }).getByRole("button", { name: "What if" }).click();
  const summaries = page.locator(".gpa-comparison .gpa-summary");
  await expect(summaries).toHaveCount(1);
  await expect(summaries).toContainText("Fall 2026 GPA");
  expect(await summaries.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
});

test("the desktop's empty GPA card offers to bring grades in", async ({ page }) => {
  await page.goto("/?view=academic");
  await page.getByRole("button", { name: "Explore empty states" }).click();
  await page.getByRole("link", { name: "Bring in grades" }).click();
  await expect(sheet(page).getByRole("heading", { name: "Bring in grades" })).toBeVisible();
});

test("the grade calculator lives in Grades, and its old address lands there", async ({ page }) => {
  await page.goto("/grade-calc");
  await expect(page).toHaveURL(/\/gpa-calc\?tab=calculator$/);
  await expect(page.getByRole("navigation", { name: "Grades views" }).getByRole("button", { name: "Calculator" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Grade calculator" })).toBeVisible();
});
