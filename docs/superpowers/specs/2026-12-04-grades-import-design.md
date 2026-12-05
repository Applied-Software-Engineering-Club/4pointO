# Bring in grades: Canvas and transcript

## Why

Students type every grade into 4pointO by hand today. Because of that, GPA, the Grades app and the desktop's grade cards are empty or out of date for most students. Students who set up from Canvas are hit hardest. The setup adds their classes to Courses (`user-courses`), but GPA reads a separate list (`gpa-calc-user-courses`), so their GPA stays blank.

This feature lets a student bring their grades in without typing:

- **This semester:** each class's running total from Canvas. That gives a live "where I stand" in each class and a projected semester GPA.
- **Past semesters:** final grades from their transcript. That gives a real cumulative GPA.

## Goals

1. A **Bring in grades** button in the Grades app opens a sheet with two parts:
   - **This semester, from Canvas.** The student drops in a screenshot of Canvas's Grades page, or pastes the page's text.
   - **Past semesters, from your transcript.** The student uploads their transcript PDF.
2. Every route ends in the same **check before saving** list. Each class found shows:
   - its code and title;
   - its percent (Canvas only);
   - its letter grade;
   - its units;
   - whether it updates a class already in Grades or adds a new one. When it updates, the old grade is shown next to the new one, for example "B+ → A-".

   The student can fix a number, change the letter or units, or untick a row. Nothing is saved until they press Save.
3. Saving writes to `gpa-calc-user-courses`. An existing row for the same class and semester is updated; otherwise a new row is added. GPA, the Grades app and the desktop's grade cards then reflect it with no other changes.
4. When the desktop's grade card has no grades this semester, it links to Bring in grades.

## Not doing

- Grades for individual assignments. The Grade Calculator app is untouched.
- Syncing on its own with no student action, such as Canvas API tokens.
- Sending screenshots to an AI or any other outside service.
- Changing Canvas setup or the reminders.

## Must not happen

- **A screenshot leaving the student's device.** Text recognition runs in their browser, and the image is never uploaded or stored.
- **A grade the student typed being overwritten without them seeing it.** Every change shows in the check list first.
- **A letter grade worked out from a percent passed off as official.** It is labeled as estimated.

## Constraints

- **No new secret keys or paid services.** The Vercel project isn't accessible yet.
- **No database change if possible.** The table already has season, year, course_name, units, letter_grade, percent_grade, source and catalog_course_id. Its limits:
  - Letter grades must be in the SJSU set: A+ to F, CR, NC, W, WU, I.
  - Percent is at most 100, with at most 2 decimals.
  - Units are between 0.5 and 6.
  - There is a unique key on (user, season, year, course_name) for manual rows, and another on (user, season, year, catalog_course_id).
- **Demo and sample mode work in memory only, like the rest of the Grades app.** Nothing is saved.
- **Signed out:** the sheet asks the visitor to sign up, like syllabus drop does.

## Approaches considered

- **A. Paste Canvas's Grades page.** Exact and free, but awkward on a phone.
- **B. Screenshot, read in the browser with open-source text recognition.** Good on phones and private, but it downloads a few MB on first use and can misread a digit.
- **C. Screenshot read by an AI model.** The most accurate, but it costs per screenshot, sends grades to an outside service, and needs a Vercel secret.

**Chosen: B and A together, feeding the same check-before-saving list** (the user's pick). The check list is where a misread from B gets caught. C could replace B later if misreads are common.

## How it works

### Reading Canvas grades (paste and screenshot share one parser)

- **The parser** takes plain text (pasted, or recognized from a screenshot) and returns the classes it finds. Each has:
  - a Canvas course name;
  - a percent, if shown;
  - a letter, if shown.
- **Matching lines:** a line counts as a class when it has a course code and a grade.
  - The code is read with the existing `canvasCourseName`, the same rule the Canvas setup uses.
  - A grade is a percent (`93.2%`) or a letter (`A-`), or both.
  - It works for the Canvas website's Grades page and the Canvas app's Grades screen.
  - Classes with no grade yet (`--`, `N/A`) are listed as "no grade yet" and unticked.
- **Percents:**
  - Over 100 (extra credit) are saved as 100, and the check list says so.
  - Anything with more than 2 decimals is rounded.
- **Letters:**
  - If Canvas shows a letter, it is used.
  - Otherwise the letter is estimated from the percent: A+ 97, A 93, A- 90, B+ 87, B 83, B- 80, C+ 77, C 73, C- 70, D+ 67, D 63, D- 60, F below. The check list marks it "estimated, your syllabus may differ".
- **Semester:** the current one, by the same rule the desktop uses (`Spring` before July, else `Fall`).
- **Screenshot:**
  - Text recognition loads only when a student chooses a screenshot, and runs off the main thread.
  - Its files are served by 4pointO itself, not a third-party site.
  - While it reads, the sheet shows "Reading your screenshot…". If it finds nothing, it suggests pasting the text instead.

### Matching to classes already in Grades

- **Matching rule:** by course code (case and spaces ignored) and semester, the same way assignments are matched to classes.
- **Units for new classes:**
  - from the catalog (`searchCourses`), when the course has one fixed unit count;
  - otherwise 3, marked so the student checks it.
- **Rows added from Canvas:** saved with `source: "catalog"` and the catalog id when the catalog has the course; otherwise `source: "manual"`.

### Transcript

- **Reading it:** the existing `/api/parse-transcript` reads the PDF, the same one Course Planner uses. Every past course with a final grade goes into the check list with its semester, grade and units.
- **Rows skipped:**
  - Grades outside the SJSU set the table allows (IC, P, NP, AU, RP, RD, IP) are listed as "not counted" and unticked.
  - So are courses with no grade, which includes the current semester's.
- **Course Planner:** it keeps its own transcript upload for the degree check, unchanged.

### Saving

- **New server action:** it takes the checked rows and validates them with the same rules as `updateUserCourses`.
- **Matching rows:** for the signed-in student, it updates the matching row or inserts a new one.
- **Batch size:** at most 60 rows a save, the existing limit.
- **Results:** it returns `{ ok, added, updated }` or `{ ok: false, error }`, not exceptions, as the Canvas actions do.
- **After saving:** the Grades app shows the new grades, and the status line says "Added 2 classes and updated 3 grades."

## Left to the builder

- The exact layout of the sheet and the check list. It should follow the setup card's look.
- The text recognition library. tesseract.js 7 (Apache-2.0) is the expected pick, with English data.
- How its files are served from 4pointO: copied into `public/` at build time, or committed.
- How to test the screenshot path. A real browser run against a fixture screenshot is preferred if it's reliable enough. Otherwise use unit tests on recognized-text samples, plus one e2e test that stubs the recognizer.
- The parser needs real samples. Before finishing, ask the user for a copy of their Canvas Grades page text and a screenshot, with any grades they want blurred or changed. Until then, build from Canvas's documented layout.
