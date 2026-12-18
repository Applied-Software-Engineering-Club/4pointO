# UI desktop and views (PR 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The desktop stops looking like a pastel bento grid. Each column reads as one panel of sections, colour only marks meaning, and each view has its own job with no widget repeated across the starter layouts.

**Architecture:** Starter layouts change in `components/dashboard/widgets.ts` (saved layouts untouched; the storage key stays `v3`). The look changes in `app/globals.css`: per-column panels on wide screens, plain next-class and focus cards, quieter small print. PR 1's deferred minors are folded in.

**Tech Stack:** Next.js 16, hand-written CSS, Playwright e2e, vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-ui-polish-design.md`

## Global Constraints

- Starter layouts (no widget on two views):
  - Overview (today): `[["next", "priorities"], ["assignments"], ["calendar"]]`
  - Academic (classes, grades, degree): `[["gpa", "finals"], ["courses", "degree"], ["professor"]]`
  - Personal: `[["notes"], ["focus"]]`
- Saved layouts are not migrated: the key stays `${namespace}.layout.${view}.v3`.
- Status colour (late, today, exam, due) stays, only on small marks. No whole-card colour fills on the desktop.
- Use the PR 1 tokens (`--text-*`, `--radius-*`, `--accent`, `--on-wall`). Fonts unchanged (Plus Jakarta Sans, Lora).
- Data-tour attributes and widget ids keep their names.

## Review Focus

- Customize mode: dragging, moving and sizing widgets still shows each widget's outline while editing.
- Widths 700–1100px, where `.widget-column` is `display: contents`: cards still have a surface there.
- Night and the scene wallpapers (Coast, Ember, Paper): panels and text stay readable.
- The tour: the "personal" and "focus" stops still find their targets, and their copy matches the new Personal.
- A sample visitor who never customized sees the new starter layouts; a student who did sees theirs unchanged.

---

### Task 1: Each view has its own job

**Files:**
- Modify: `components/dashboard/widgets.ts` (the `starter` map and its comment)
- Modify: `components/dashboard/FirstMinuteTour.tsx` (copy only: "personal" stop says "notes or focus timer"; "focus" stop drops "and calendar")
- Test: `e2e/desktop.e2e.ts` ("the tabs switch between workspaces"), `components/dashboard/widgets.test.ts` if it exists, else add `starter layouts don't repeat a widget` there

- [ ] **Step 1:** Write `test("starter layouts don't repeat a widget")`: collect visible ids of `starterLayout(view)` for the three views; assert no id appears twice and the three lists equal the Global Constraints. Update the e2e tab-switch test: Academic shows `gpa`, `finals`, `degree`; Personal shows 2 cards; Overview shows `next`, `priorities`, `assignments`, `calendar` and not `finals`, `gpa`, `professor`.
- [ ] **Step 2:** Run `npx vitest run components/dashboard` and `npx playwright test e2e/desktop.e2e.ts -g "tabs switch" --project=laptop`. Expected: FAIL.
- [ ] **Step 3:** Change the starter map and the tour copy.
- [ ] **Step 4:** Rerun both, plus `npx playwright test e2e/tour.e2e.ts e2e/sample.e2e.ts`. Expected: PASS (fix only expectations that named the old Overview cards).
- [ ] **Step 5:** Commit: `"Each view has its own job"`.

### Task 2: Columns read as panels, colour only means something

**Files:**
- Modify: `app/globals.css`
- Test: `e2e/desktop.e2e.ts`

- [ ] **Step 1:** Write `test("the desktop is calm: panels, not floating pastel cards")` (laptop only): on Overview, `.widget-column` has a non-transparent background and a 1px border; `.card-next` background equals the column's surface (no blue fill); `.dashboard-card` has `box-shadow: none`; in Customize mode a card has a visible outline (border width ≥ 1px).
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** On wide screens (where `.widget-column` is a box): the column gets `--surface`, a 1px `--border`, `--radius-md`; cards inside lose their own border, background, radius and shadow and are separated by a hairline top border; no hover lift. Below that breakpoint cards keep their own surface. In Customize mode cards keep their own outline. `.card-next` and `.card-focus` become plain surface: next class title in foreground, its time in `--accent`, the open button outline-style; focus timer numerals in foreground, Start button `.button.dark`. Remove the `color-mix` wallpaper tints for those two cards and their night variants. The GPA card's "Try a grade scenario" becomes a `.card-link` text link.
- [ ] **Step 4:** Run the test and `npx playwright test e2e/desktop.e2e.ts e2e/tour.e2e.ts`. Expected: PASS.
- [ ] **Step 5:** Screenshot Overview, Academic, Personal at 1280, 900 and phone; day, night and Coast. Fix contrast or spacing problems found.
- [ ] **Step 6:** Commit: `"Columns read as panels, colour only means something"`.

### Task 3: Quieter small print, and PR 1's loose ends

**Files:**
- Modify: `components/dashboard/useDashboardWidgets.tsx`, `components/dashboard/FinalsWidget.tsx`, `components/NavBar.tsx`, `components/os/AppWindow.tsx`, `app/globals.css`
- Test: `e2e/desktop.e2e.ts`

- [ ] **Step 1:** Write `test("widgets explain themselves in a line, not an i")`: no `.info-tip` on the desktop; the Do next card contains "Late work first, then by due date."; the Finals card contains "Assumes your grade so far covers everything but the final."
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Replace both info tips with those lines as `<p className="card-note">` under the list (muted, `--text-xs`). Then the loose ends: the NavBar tabs placeholder gets the tabs' height; phone `.card-notes textarea` and `.brand-lockup > span` go back to their pre-PR-1 sizes (24px/25px); `.profs-app > .tool-header` loses its extra top margin; remove the unused `chrome` prop and `.app-window-bare` rules; the notification badge uses `--radius-full`.
- [ ] **Step 4:** Run the test and `npx tsc --noEmit`, `npx eslint` on changed files, `npx playwright test e2e/desktop.e2e.ts e2e/app.e2e.ts`. Expected: PASS, clean.
- [ ] **Step 5:** Commit `"Quieter small print, and loose ends from the shared look"`, push, open the PR.
