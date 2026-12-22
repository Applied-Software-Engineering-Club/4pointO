import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Every screen passes an axe-core scan (WCAG 2.1 A and AA, plus axe's best practices), on the day
 * and night wallpapers, so contrast is checked in both.
 */
const axe = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const screens = ["/", "/?view=academic", "/?view=personal", "/syllabus-tracker", "/syllabus-tracker?tab=calendar", "/gpa-calc", "/course-planner", "/rate-my-professor", "/privacy", "/final?need=72&for=A&class=CS+146"];

for (const wall of ["day", "night"]) {
  test(`every screen passes an accessibility scan on the ${wall} wallpaper`, async ({ page }) => {
    test.slow(); // Scans ten screens.
    await page.addInitScript((choice) => {
      sessionStorage.setItem("4pointo.booted", "1");
      sessionStorage.setItem("4pointo.locked", "1");
      localStorage.setItem("4pointo.tour.demo", JSON.stringify("done")); // The tour has its own tests.
      localStorage.setItem("4pointo.wallpaper", JSON.stringify(choice));
    }, wall);
    const problems: string[] = [];
    async function scan(screen: string) {
      // Contrast is read from the settled colours: fades (the wallpaper's ink, the day sentence) are skipped.
      await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; animation: none !important; }" });
      await page.waitForTimeout(300);
      await page.addScriptTag({ content: axe });
      const found = await page.evaluate(async () => {
        const result = await (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
          resultTypes: ["violations"],
        });
        return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
      });
      problems.push(...found.map((problem) => `${screen} ${problem}`));
    }
    for (const screen of screens) {
      await page.goto(screen);
      await page.locator("main").first().waitFor();
      await scan(screen);
    }
    // The add and edit window, and the bar that undoes a change.
    await page.goto("/syllabus-tracker");
    await page.getByRole("button", { name: "Add assignment" }).click();
    await page.getByLabel("What’s due?").fill("Lab 5 CS 147 fri 5pm");
    await scan("add an assignment");
    await page.getByLabel("What’s due?").press("Enter");
    await page.getByRole("button", { name: "Undo" }).waitFor();
    await scan("undo bar");
    await page.getByRole("button", { name: "Edit Lab 5 (5 PM)" }).click();
    await scan("edit an assignment");
    // The calendar's windows, and a day with nothing on it.
    await page.goto("/syllabus-tracker?tab=calendar");
    await page.getByRole("button", { name: "Add event" }).click();
    await scan("add an event");
    await page.keyboard.press("Escape");
    await page.getByRole("region", { name: "Calendar" }).getByRole("button", { name: /CS 146/ }).last().click();
    await scan("a class's times");
    await page.keyboard.press("Escape");
    await page.getByRole("checkbox", { name: "Cache simulator" }).click();
    await scan("calendar, one done");
    expect(problems).toEqual([]);
  });
}
