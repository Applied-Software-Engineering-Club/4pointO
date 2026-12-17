# UI shared look (PR 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One visual system across the app: new type faces and a fixed type scale, three radii, quiet non-pill buttons, one tab style for the four tab bars, and one shared header for every tool page, with Grades inside the shared window frame.

**Architecture:** Design tokens live in `:root` in `app/globals.css`; existing rules are moved onto them by a one-off mapping script (not committed) and then hand-checked. A small `ToolHeader` component gives Courses, Grades, Degree and Profs the same header. No behavior changes.

**Tech Stack:** Next.js 16 (`next/font/google`), hand-written CSS in `app/globals.css` and `app/phone.css`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-17-ui-polish-design.md`

## Global Constraints

- Faces: IBM Plex Sans (UI, weights 400/500/600/700) and Newsreader (display, weights 400/500/600), via `next/font/google`, CSS variables `--font-ui` and `--font-display`.
- The display face is used only for page titles (`h1`), the greeting, the daily sentence, and dialog/setup headings. Never for widget content or numbers.
- Type scale tokens: `--text-xs: 11.5px`, `--text-sm: 12.5px`, `--text-md: 14px`, `--text-lg: 19px`, `--text-xl: 28px` (amends the spec's draft values to keep current density; the small-print floor block at the end of `globals.css` stays and wins).
- Radius tokens: `--radius-sm: 8px` (controls), `--radius-md: 14px` (panels, dialogs, windows), `--radius-full: 999px` (avatars, dots, count badges and tags only).
- Accent: `--accent: #0b5cad`, `--accent-soft: #e3eefa`; night equivalents set where night overrides live.
- No change to behavior, saved data, tour targets (`data-tour` attributes) or test ids.
- The logo artwork is not recolored.

## Review Focus

- Night wallpaper (`html[data-daypart="night"]`): every changed control keeps readable contrast; check by screenshot at night.
- Phone width (Pixel 7): the underline tab bars must not overflow or wrap into two lines; the workspace tabs in the header stay one row.
- Floating windows (the `@floating` slot): Grades opened over the desktop still renders correctly now that it has chrome.
- Large display numbers (GPA, finals answer, focus timer) keep their size and use tabular figures in the UI face.
- Existing e2e locators that use accessible roles and names (tabs, "Desktop" link) keep passing: names and roles must not change.

---

### Task 1: Faces and the type scale

**Files:**
- Modify: `app/layout.tsx` (fonts)
- Modify: `app/globals.css`, `app/phone.css` (tokens and font sizes)

**Interfaces:**
- Produces: CSS variables `--font-ui`, `--font-display`, `--text-xs|sm|md|lg|xl`, `--radius-sm|md|full`, `--accent`, `--accent-soft` (used by Tasks 2–4).

- [ ] **Step 1:** In `app/layout.tsx` replace `Plus_Jakarta_Sans`/`Lora` with `IBM_Plex_Sans` (`variable: "--font-ui"`, weights above) and `Newsreader` (`variable: "--font-display"`, weights above); keep the same `className` wiring on `<html>`.
- [ ] **Step 2:** In `globals.css` add the tokens from Global Constraints to `:root`; point `@theme` `--font-sans` at `var(--font-ui)` and `--font-serif` at `var(--font-display)`; replace every `var(--font-jakarta)` with `var(--font-ui)` and `var(--font-lora)` with `var(--font-display)`.
- [ ] **Step 3:** Remove the display face from widget content: `.card-next h2.next-title`, `.gpa-number`, `.timer-value`, `.card-next .empty-state p`, `.prof-detail blockquote`, `.finals-answer strong`, `.gpa-stat strong, .comparison-numbers strong`, `.comparison-numbers`, `.card-notes textarea`, `.customize-controls strong`, `.numbers h2` now use `var(--font-ui)` with `font-variant-numeric: tabular-nums` where they show figures, weight 600.
- [ ] **Step 4:** Map literal `font-size: Npx` in both stylesheets to tokens with a throwaway script in the scratchpad: N ≤ 11.75 → `--text-xs`; ≤ 13 → `--text-sm`; ≤ 16 → `--text-md`; ≤ 22 → `--text-lg`; ≤ 30 → `--text-xl`; larger values (display numbers) stay literal. `clamp(...)` values stay.
- [ ] **Step 5:** Run `npx tsc --noEmit` and `npx playwright test e2e/desktop.e2e.ts --project=laptop`. Expected: clean, all pass.
- [ ] **Step 6:** Screenshot Overview, Academic, Courses, Grades, Degree on laptop and phone, day and night; fix any overflow the new faces cause.
- [ ] **Step 7:** Commit: `git commit -m "New faces and a fixed type scale"` (with the Co-Authored-By line).

### Task 2: Radii and buttons

**Files:**
- Modify: `app/globals.css`, `app/phone.css`

**Interfaces:**
- Consumes: `--radius-sm|md|full` from Task 1.

- [ ] **Step 1:** Map literal `border-radius` with a throwaway script: 2–4px stay (bars and marks); 5–12px → `var(--radius-sm)`; 13–30px → `var(--radius-md)`; 40px and 999px/100%/50% → keep only on avatars, dots, count badges, tags and progress tracks, otherwise `var(--radius-sm)`. Compound values (e.g. `22px 22px 0 0`) map each part the same way.
- [ ] **Step 2:** `.button`: `border-radius: var(--radius-sm)`, no hover shadow; `.button.dark` stays the one solid style. Card shadows: `.dashboard-card` and `.app-window-body` drop to a single hairline-strength shadow (`0 1px 2px #2223220d`).
- [ ] **Step 3:** Run `npx playwright test e2e/desktop.e2e.ts e2e/start.e2e.ts --project=laptop`. Expected: all pass.
- [ ] **Step 4:** Screenshot the same screens; check the Customize toolbox and dialogs.
- [ ] **Step 5:** Commit: `"Three radii and quieter buttons"`.

### Task 3: One tab style

**Files:**
- Modify: `components/WorkspaceNav.tsx`, `apps/syllabus-tracker/frontend/SyllabusTracker.tsx`, `apps/course-planner/frontend/CoursePlanner.tsx`, `components/grades/GradesWorkspace.tsx` (class names only)
- Modify: `app/globals.css` (replace `.workspace-tabs` look, `.pill-tabs`, `.grades-tabs` with `.tabs`)
- Test: `e2e/desktop.e2e.ts`

**Interfaces:**
- Produces: CSS class `.tabs` on the tab container; the current item is marked by `aria-current`, `aria-selected="true"` or `aria-pressed="true"` (whichever the bar already uses).

- [ ] **Step 1: Write the failing test** `test("every tab bar uses the one tab style")` in `e2e/desktop.e2e.ts`: for `/` (workspace nav), `/syllabus-tracker`, `/gpa-calc`, `/course-planner`, assert the bar (`nav[aria-label="Workspace"]`, `[aria-label="Courses views"]`, `[aria-label="Grades views"]`, `[aria-label="Degree views"]`) has class `tabs`, and that its current item's computed `border-bottom-color` equals the computed `--accent` color while a non-current item's is transparent.
- [ ] **Step 2:** Run `npx playwright test e2e/desktop.e2e.ts -g "one tab style" --project=laptop`. Expected: FAIL (class missing).
- [ ] **Step 3:** Add `tabs` to the four containers (keep existing classes only where other rules depend on them); write `.tabs`: no background track, items `padding: 8px 2px`, `gap: 22px`, `font: 500 var(--text-sm) var(--font-ui)`, muted color, current item foreground color with a 2px `--accent` bottom border; header variant keeps vertical centering. Remove the old pill rules.
- [ ] **Step 4:** Run the test again and `npx playwright test e2e/desktop.e2e.ts e2e/grades.e2e.ts e2e/tour.e2e.ts`. Expected: PASS (both projects).
- [ ] **Step 5:** Commit: `"One tab style for every tab bar"`.

### Task 4: Every tool opens the same way

**Files:**
- Create: `components/os/ToolHeader.tsx`
- Modify: `app/gpa-calc/page.tsx` (drop `chrome={false}`), `components/grades/GradesWorkspace.tsx`, `apps/syllabus-tracker/frontend/SyllabusTracker.tsx`, `apps/course-planner/frontend/CoursePlanner.tsx`, the Profs page header (`.profs-app h1` owner), `app/globals.css`
- Test: `e2e/desktop.e2e.ts`

**Interfaces:**
- Produces: `ToolHeader({ title: string; purpose: string; action?: ReactNode; children?: ReactNode }): JSX.Element` rendering `<header className="tool-header">` with `h1`, one `p`, the action on the right, and `children` (the tab bar) below.

- [ ] **Step 1: Write the failing test** `test("every tool has the window frame and the same header")`: for `/syllabus-tracker` (Courses), `/gpa-calc` (Grades), `/course-planner` (Degree), assert the link named "Close and return to your desktop" is visible and `.tool-header h1` has text `Courses` / `Grades` / `Degree`, with a non-empty `.tool-header p`.
- [ ] **Step 2:** Run it. Expected: FAIL (Grades has no frame; Courses has no h1).
- [ ] **Step 3:** Build `ToolHeader`; use it in Courses (purpose: "Your classes, assignments and week.", action: none here; tabs as children), Grades (purpose: "Your GPA, what-if grades and the grade calculator.", action: the existing "Bring in grades" button; tabs as children; the What if tab's own `h1` becomes `h2`), Degree (existing title, line and "Upload transcript" action; tabs as children), Profs (title "Professors", purpose: "Reviews from SJSU students."). Give Grades the window frame. Remove `.grades-bar`, `.pane-heading` rules that the header replaces.
- [ ] **Step 4:** Run the test and `npx playwright test e2e/grades.e2e.ts e2e/sample.e2e.ts e2e/desktop.e2e.ts`. Expected: PASS. Fix locators only where a heading level legitimately changed (What if `h1` → `h2`).
- [ ] **Step 5:** Screenshot the four tools on laptop and phone, day and night, plus Grades as a floating window over the desktop.
- [ ] **Step 6:** Commit: `"Every tool opens the same way"`, push, open the PR (body ends with the Generated-with line).
