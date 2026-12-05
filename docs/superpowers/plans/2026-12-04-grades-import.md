# Bring in Grades Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Students bring grades into the Grades app from a screenshot or the pasted text of Canvas's Grades page (this semester), and from their transcript PDF (past semesters). Everything goes through a check-before-saving list.

**Architecture:**
- Pure functions turn text into found grades and match them to the student's existing Grades rows.
- Two server actions look up catalog units and save the checked rows into `gpa-calc-user-courses`.
- A dialog in the Grades app runs the flow. Screenshots are read in the browser by tesseract.js, using files 4pointO serves itself.

**Tech Stack:** Next.js 16 server actions, React 19, Supabase, tesseract.js 7 with `@tesseract.js-data/eng`, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-grades-import-design.md`

## Global Constraints

- **No new secret keys, paid services or database migrations.**
- **Allowed letters:** `A+ A A- B+ B B- C+ C C- D+ D D- F CR NC W WU I`.
- **Percent:** at most 100, with at most 2 decimals.
- **Units:** 0.5 to 6.
- **Batch size:** at most 60 rows per save (`MAX_COURSE_BATCH`).
- **Estimated letter scale:** A+ 97, A 93, A- 90, B+ 87, B 83, B- 80, C+ 77, C 73, C- 70, D+ 67, D 63, D- 60, F below.
- **Units for a new class without a single catalog unit count:** 3, flagged as guessed.
- **Semester:** `Spring` before July, else `Fall`, in Pacific time (same as `emptyDashboard`).
- **Screenshots:** never uploaded or stored.
- **Text recognition files:** served from `/ocr/`, never a CDN.
- **Demo (`preview`):** works in memory only.
- **Signed out:** the dialog says to sign up and calls `openAuth("sign-up")`.
- **Server actions:** return results (`{ ok: false, error }`), never throw to the client.
- **Copy:** plain, no slogans. Files are CRLF.

## Review Focus

1. **Grades page pasted with Courses I'm Teaching or other noise.**
   - Expected: only rows with a course code and a grade come in. Headers, "Total", "GPA 3.5" lines and footer text don't.
   - Test: a `canvasGrades.test.ts` case.
2. **Course name and grade on separate lines** (Canvas app copy, or recognized text that breaks the row).
   - Expected: the grade on the next line still attaches to the course.
   - Test: a `canvasGrades.test.ts` case.
3. **The same class appearing twice** (a lecture and a lab with the same code, or a pasted page that repeats).
   - Expected: one row, the first one.
   - Test: a `canvasGrades.test.ts` case.
4. **A Grades row named "CS 146 - Data Structures" matched against Canvas's "CS 146".**
   - Expected: it updates that row rather than adding a duplicate.
   - Test: a `matchGrades.test.ts` case.
5. **A save whose existingId belongs to someone else, or was deleted in another tab.**
   - Expected: the whole save fails with "Couldn't save these grades." and nothing is written.
   - Test: an `importGrades.test.ts` case on `checkSaveRows`, plus the ownership check in the action.

---

### Task 1: Read grades out of Canvas text

**Files:**
- Create: `apps/calculator-app/backend/grades/canvasGrades.ts`
- Test: `apps/calculator-app/backend/grades/canvasGrades.test.ts`

**Interfaces:**
- **Consumes:** `canvasCourseName(name)` from `apps/syllabus-tracker/backend/canvas/feed.ts`.
- **Produces:**
  - `type FoundGrade = { code: string; title: string; season: string; year: string; percent: number | null; letter: string | null; estimated: boolean; units: number | null; note: "" | "capped" | "no-grade" | "not-counted" }`
  - `currentTerm(date: string): { season: "Spring" | "Fall"; year: string }`, where `date` is `YYYY-MM-DD`.
  - `letterFor(percent: number): string`
  - `parseCanvasGrades(text: string, date: string): FoundGrade[]`

- [ ] **Step 1: Write failing tests** for these cases:
  1. `letterFor(93) === "A"`, `letterFor(92.99) === "A-"`, `letterFor(59.9) === "F"`, `letterFor(97) === "A+"`.
  2. `currentTerm("2026-12-04")` gives `{ season: "Fall", year: "2026" }`, and `currentTerm("2027-02-01")` gives `{ season: "Spring", year: "2027" }`.
  3. **Website table, tab-separated.** Input: `"Course\tGrade\nCS 146 Data Structures Sec 03 Fall 2026\t93.2%\nCMPE 131-02 Software Engineering\tA- (91.05%)\nPHIL 134 Ethics\t--"`. Expected:
     - CS 146, 93.2, letter "A", estimated true;
     - CMPE 131, 91.05, letter "A-", estimated false;
     - PHIL 134, percent null, letter null, note "no-grade".
  4. **Canvas app layout**, name and grade on consecutive lines: `"MATH 42 Discrete Math\n88.4%\nSTAT 95\nB+"`. Expected: MATH 42 88.4 B+ estimated; STAT 95 null percent, letter B+, not estimated.
  5. **Noise.** Input: `"Grades for Maya\nCourses I'm Taking\nTotal 93.2%\nGPA 3.5\nCS 146\t93%\nCS 146 Lab\t95%"`. Expected: exactly one row, CS 146 at 93.
  6. **Over 100%.** `"CS 151\t104.5%"` gives percent 100, note "capped", letter "A+". A percent like `"88.456%"` gives 88.46.
- [ ] **Step 2:** `npx vitest run apps/calculator-app/backend/grades/canvasGrades.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement.**
  - Split the text into lines. A course line is one where `canvasCourseName(line)` has `numbered: true`. Lines without a code are skipped.
  - Look for the grade on the course line after the code, or else on the very next line if that line has no code of its own.
  - **Grade pattern:** an optional letter (`[A-D][+-]?|F`, only when it is the whole cell, or next to a percent as `A- (91%)` or `91% A-`), and/or a percent (`\d{1,3}(\.\d+)?\s*%`). `--`, `N/A` and `No grade` mean no grade yet.
  - The title is `canvasCourseName(...).title`. Dedupe by code and keep the first.
  - The semester comes from `currentTerm(date)`. `units` is null.
- [ ] **Step 4:** Rerun the test. Expected: PASS.
- [ ] **Step 5: Commit** "Read grades out of Canvas's Grades page".

### Task 2: Match found grades to Grades rows; transcript rows

**Files:**
- Create: `apps/calculator-app/backend/grades/matchGrades.ts`
- Test: `apps/calculator-app/backend/grades/matchGrades.test.ts`

**Interfaces:**
- **Consumes:**
  - `FoundGrade`, `letterFor` (Task 1)
  - `DisplayUserCourse` (`listUserCourses.ts`)
  - `TranscriptCourse` (`apps/course-planner/backend/parseTranscript.ts`)
- **Produces:**
  - `type ImportRow = FoundGrade & { key: string; existingId: string | null; previous: string; include: boolean; unitsGuessed: boolean; catalogId: string | null }`. Here `previous` is like `"B+ · 88%"`, or `""` when the row is new or had no grade.
  - `transcriptGrades(courses: TranscriptCourse[]): FoundGrade[]`
  - `matchGrades(found: FoundGrade[], existing: DisplayUserCourse[], catalog: Record<string, { id: string; units: number | null }>): ImportRow[]`

- [ ] **Step 1: Write failing tests** for these cases:
  1. **Matching by code.** An existing Fall 2026 row named `"CS 146 - Data Structures"` with B+ and 88 is matched by found CS 146 (Fall 2026). The row gets `existingId` set, `previous` is `"B+ · 88%"`, units come from the existing row's credits, `include` is true and `unitsGuessed` is false.
  2. **Different semester.** A found CS 146 in Spring 2027 does not match a Fall 2026 row, so `existingId` is null.
  3. **New with catalog units.** `catalog["CS 146"] = { id: "cat-1", units: 3 }` gives units 3, catalogId "cat-1" and `unitsGuessed` false. Without a catalog entry, units are 3, `unitsGuessed` is true and catalogId is null.
  4. **No grade or not counted.** A found row with note "no-grade" or "not-counted" has `include` false.
  5. **Transcript conversion.** `transcriptGrades` maps `{code:"CS 46A", letterGrade:"B", units:"4", season:"Spring", year:"2025"}` to `{code:"CS 46A", letter:"B", estimated:false, percent:null, units:4}`.
     - A letter outside the allowed set (`"P"`, `"IP"`, `"RP"`) gets note "not-counted".
     - An empty letter gets note "no-grade".
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Compare codes with uppercase and spaces removed, and match at a word boundary the same way `matchCourse` does in `feed.ts`. Write a local copy that takes `{ id, courseName }`.
  - The key is `${season}-${year}-${code}`.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Commit** "Match imported grades to the student's classes".

### Task 3: Server actions to look up units and save

**Files:**
- Create: `apps/calculator-app/backend/grades/importGrades.ts` (`"use server"`)
- Create: `apps/calculator-app/backend/grades/saveRows.ts` (pure, so it can be tested)
- Test: `apps/calculator-app/backend/grades/importGrades.test.ts`

**Interfaces:**
- **Consumes:**
  - `ImportRow` (Task 2)
  - `searchCourses`
  - `listUserCourses`
  - `createClient` from `@/utils/supabase/server`
  - `MAX_COURSE_BATCH`, `SEASONS`
- **Produces:**
  - `type SaveRow = { existingId: string | null; code: string; season: string; year: string; letter: string | null; percent: string | null; units: number; catalogId: string | null }`
  - `toSaveRows(rows: ImportRow[]): SaveRow[]`. It keeps only included rows; the percent becomes a string with at most 2 decimals.
  - `checkSaveRows(rows: SaveRow[]): string | null`. It returns the error text or null.
  - `lookUpUnits(codes: string[]): Promise<Record<string, { id: string; units: number | null }>>`
    - At most 20 codes.
    - The catalog match is the course whose compact code equals the code.
    - `units` comes from `units_min` when it equals `units_max`, otherwise null.
    - Errors give `{}`.
  - `type SaveGradesResult = { ok: true; added: number; updated: number; courses: DisplayUserCourse[] } | { ok: false; error: string }`
  - `saveImportedGrades(rows: SaveRow[]): Promise<SaveGradesResult>`

- [ ] **Step 1: Write failing tests** for `checkSaveRows`:
  - Valid rows give null.
  - These each give `"Couldn't save these grades."`:
    - 61 rows;
    - a letter `"P"`;
    - percent `"100.5"`;
    - units 7;
    - season `"Autumn"`;
    - year `"26"`;
    - a code longer than 120 characters;
    - two rows with the same existingId;
    - two new rows with the same code and semester.
  - `toSaveRows` drops `include: false` rows and turns percent 88.456 into `"88.46"`.
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Pure part (`saveRows.ts`):** `checkSaveRows` and `toSaveRows`.
  - **`saveImportedGrades` (`importGrades.ts`):**
    1. Check the rows.
    2. Get the user. If signed out, return `{ ok:false, error:"Sign in to save grades." }`.
    3. Verify that every existingId belongs to the user with one `select id ... in(ids)`. If any is missing, fail.
    4. Update existing rows: letter_grade, percent_grade and units.
    5. Insert new rows with `source` set to `catalog` when there's a catalogId, else `manual`. On a unique conflict (23505), find that row and update it instead.
    6. Return counts and a fresh `listUserCourses()`.
    7. Any database error gives `{ ok:false, error:"Couldn't save these grades." }`.
- [ ] **Step 4:** Run the test. Expected: PASS. Run `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 5: Commit** "Save imported grades".

### Task 4: Read screenshots in the browser

**Files:**
- Create: `scripts/copy-ocr-files.mjs`
  - Copies `tesseract.js/dist/worker.min.js`, every `tesseract.js-core/*.wasm.js`, and `@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz` into `public/ocr/`.
- Modify: `package.json` (`"postinstall": "node scripts/copy-ocr-files.mjs"`)
- Modify: `.gitignore` (`/public/ocr/`)
- Create: `components/grades/readScreenshot.ts`

**Interfaces:**
- **Produces:** `readScreenshot(file: File, onProgress?: (share: number) => void): Promise<string>`, which resolves to the recognized text.
  - It does `await import("tesseract.js")`, then `createWorker("eng", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", logger })`, recognizes the file, terminates the worker, and returns `data.text`.
  - It rejects with `Error("Couldn't read that picture.")` on failure.
  - A test-only override is allowed: if `window.__readScreenshot` is set, use it. Only e2e may set it.

- [ ] **Step 1:** Write the copy script and run it with `node scripts/copy-ocr-files.mjs`. Expected: `public/ocr/` holds `worker.min.js`, 6 `.wasm.js` files and `eng.traineddata.gz`.
- [ ] **Step 2:** Write `readScreenshot.ts`. Check it in Task 5's e2e test against a real screenshot.
- [ ] **Step 3: Commit** "Read grade screenshots on the device".

### Task 5: The Bring in grades dialog

**Files:**
- Create: `components/grades/GradeImport.tsx`
- Modify: `components/grades/GradesWorkspace.tsx`
  - A "Bring in grades" button in `.grades-toolbar`.
  - Open the dialog when the URL has `?import=1`.
  - Apply the saved courses to state.
- Modify: `components/dashboard/useDashboardWidgets.tsx:119`. The empty GPA card's action becomes "Bring in grades" with `href="/gpa-calc?import=1"`.
- Modify: `app/globals.css` (`.grade-import` styles, following `.setup-card`)
- Test: `e2e/grades.e2e.ts`

**Interfaces:**
- **Consumes:** all of Tasks 1–4, plus `openAuth` from the auth dialog module, and `searchDemoCourses`/`demoGpaCourses` in demo.
- **Produces:** `GradeImport({ courses, preview, signedIn, onSaved, onClose }: { courses: DisplayUserCourse[]; preview: boolean; signedIn: boolean; onSaved: (courses: DisplayUserCourse[], message: string) => void; onClose: () => void })`

**Steps of the dialog:**
1. **Choose.** Two sections:
   - **This semester, from Canvas.** The help text says to open Grades in Canvas and screenshot it or copy everything on the page. Then:
     - a "Choose screenshot" file input accepting `image/*`;
     - a textarea, "Or paste the page's text", with a "Read text" button.
   - **Past semesters, from your transcript.** A "Choose PDF" input that posts to `/api/parse-transcript`, the same as `CoursePlanner.uploadTranscript`.
2. **Reading.** A status message: "Reading your screenshot…" (with progress), or "Reading your transcript…".
3. **Check.**
   - A table: a checkbox, code and title, then the grade. The grade shows as an editable percent for Canvas rows plus a letter select, with "estimated" when estimated.
   - Then editable units, with "check this" when guessed, and a change column: "New" or `previous → new`.
   - The footer reads "These are estimates until your final grades are in." when any letter is estimated.
   - Changing the percent re-estimates the letter only while the letter is still the estimate.
   - When nothing is found: "Didn't find any grades. Try pasting the page's text instead." (screenshot), or the transcript error.
4. **Save.**
   - Signed in: `saveImportedGrades`, then `onSaved(result.courses, "Added N classes and updated M grades.")`.
   - Demo: build the courses in memory.
   - Signed out: instead of Save, a "Sign up to save" button that calls `openAuth("sign-up")`.

- [ ] **Step 1: Write failing e2e tests** in `e2e/grades.e2e.ts`. Run them against the demo, with boot and lock skipped as in `start.e2e.ts`.
  1. **Pasting adds and updates.** Paste `"CS 146 Data Structures\t96.5%\nCMPE 131 Software Engineering\t88%"`, then Read text.
     - The check list shows CS 146 as "A- · 91% → A · 96.5%" and CMPE 131 as New with letter B+ (estimated) and 3 units "check this".
     - Save shows "Added 1 class and updated 1 grade.", and the Grades table shows CMPE 131.
  2. **A screenshot is read on the device.**
     - Render an HTML table of two classes in a separate page, screenshot it to a buffer, and set it on the file input.
     - The check list shows both codes and percents.
     - No request leaves the page with the image: assert no request body over 50 KB goes to any URL other than `/ocr/*` GETs.
  3. **The transcript fills past semesters.** Use a fixture PDF if the repo has one; otherwise stub `/api/parse-transcript` with `page.route` returning two courses. The check list shows Spring 2025 rows, and saving adds them.
  4. **Unticking a row keeps it out of the save.**
  5. **The desktop's empty GPA card links to the dialog.** Use the demo's "Explore empty states", click "Bring in grades", and the dialog opens.
- [ ] **Step 2:** `npx playwright test e2e/grades.e2e.ts`. Expected: FAIL.
- [ ] **Step 3:** Build `GradeImport` and the wiring above. Use `<dialog>` like the other sheets, label it with `aria-labelledby`, and move focus to the heading on each step, as `GetStarted` does.
- [ ] **Step 4:** Rerun the test. Expected: PASS on laptop and phone.
- [ ] **Step 5: Commit** "Bring in grades from Canvas or a transcript".

### Task 6: Verify and open the PR

- [ ] Run `npx tsc --noEmit`, `npx eslint`, `npx vitest run`, `node scripts/check-preview-boundary.mjs` and `npx playwright test`. Expected: all green.
- [ ] Signed in on the real dev server (port 3200, test account): paste a sample, save, check that the GPA widget shows a semester GPA, then delete the added rows again through Grades.
- [ ] Ask the user for a real Canvas Grades text sample and a screenshot. Add them, with any grades they want changed, as parser test cases.
- [ ] Push, then open the PR with the design and plan links. Don't merge without the user's go-ahead.
