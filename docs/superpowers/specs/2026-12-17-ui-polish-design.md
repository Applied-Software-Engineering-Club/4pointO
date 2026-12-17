# UI polish: from pastel dashboard to a well-made planner

## Why

The user wants 4pointO to look less like generic AI-made design ahead of the SJSU launch (late January 2027), and to tidy how screens are structured. An audit of every main screen (laptop and phone, local demo) found these tells:

- Every widget and row is the same floating rounded card with a soft shadow, many with their own pastel fill (blue next class, green focus, yellow/green GPA tiles): the "pastel bento" look.
- Four different pill tab bars (workspace views, Courses, Grades, Degree), plus pill buttons, chips and day buttons.
- The serif-greeting-over-geometric-sans template pairing, with the serif leaking into widget content (class names, "99%").
- Uneven structure: Grades has no window frame or back bar while Courses, Degree and Profs do; Academic repeats most of Overview.
- Busy small print: middle-dot captions, "i" icons, "Check manually" ten times on Degree.
- The stylesheet has about 20 border radii and 30+ font sizes.

## Goals

- It reads as a calm, well-made student planner, not a startup dashboard.
- One visual system: few radii, a fixed type scale, one accent, color only where it means something.
- Every tool opens the same way, and each desktop view has its own job.

## Non-goals

- No new features, no data or database changes.
- No change to what widgets do, only how they look and where they sit by default.
- The logo artwork stays as is ("never recolor").

## Anti-goals (a failure even if it works)

- Trading one trend for another (glassmorphism, neon, heavy gradients).
- Losing information density or contrast (the earlier readability pass set a small-print floor; keep it).
- Breaking saved layouts, the tour's targets, or the e2e tests' meaning.

## Approaches considered

1. **Restyle in place, token first (picked).** Add design tokens (type scale, radii, spacing, accent) to `globals.css`, move existing rules onto them, and fix structure screen by screen. Keeps the custom-CSS architecture the app already uses; reviewable in three PRs.
2. **Rebuild on Tailwind utilities or a component library.** More consistent long-term, but a rewrite of most markup weeks before launch, and the app's CSS is mostly hand-written classes, not Tailwind.
3. **Only swap fonts and colors.** Cheap, but leaves the card-everything structure and the four tab bars, which are the biggest tells.

## The design

**Type.** One display serif used only for page titles and the daily sentence; one sans for everything else; tabular numbers for figures. A fixed scale of five text sizes (my call: 11.5, 12.5, 14, 19, 28 px as `--text-xs` … `--text-xl`, plus the greeting's clamp; kept close to today's sizes so dense widgets don't overflow), with the small-print floor kept. My call on faces: replace Plus Jakarta Sans and Lora with IBM Plex Sans (body, tabular figures, academic/institutional feel) and Newsreader (display), both via `next/font/google`.

**Shape and color.** Three radii (`--radius-sm` 8px for controls, `--radius-md` 14px for panels, `--radius-full` for avatars and dots only). Desktop sections are split by headings and hairlines rather than floating shadowed cards; widgets sit on one shared surface panel per column. One accent (a deep blue, close to SJSU blue) for links, selection and the primary state; status colors (late, today, exam) stay but only on small marks, never as whole-card fills.

**Controls.** One tab style (underline tabs) for every tab bar; one solid primary button per screen, everything else quiet (outline or text). Pills stay only for counts and tags.

**Structure.**
- Every tool page uses the same window frame and header: title, one line on what it's for, main action on the right. Grades joins it.
- Each view has its own job by default: Overview is today; Academic is classes, grades and degree; Personal is notes, calendar and focus. No widget shows on two views in the starter layouts (saved layouts are left alone).
- Degree requirement groups collapse to a progress line you open; "Check manually" becomes one note per group.
- Courses lists assignments grouped by week as plain rows, not 15 boxed cards.
- Small print trimmed: drop the "i" icons where a short line of text can say it.

## Delivery

Three PRs, each opened as soon as targeted checks pass (CI runs the full suite):

1. **Shared look and tool frames:** tokens, fonts, radii, buttons, the one tab style across all four tab bars, Grades in the shared frame.
2. **Desktop and its views:** flatter widgets, one accent, starter layouts without repeats, header and dock tidy.
3. **Courses, Grades and Degree:** week-grouped assignments, collapsible degree groups, Grades header.

## Left to the builder

Exact token values beyond those named, night-mode equivalents, and per-widget spacing, within the rules above. Screens are checked by screenshot on laptop and phone, day and night, after each PR.
