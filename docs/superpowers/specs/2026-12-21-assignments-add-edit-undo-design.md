# Assignments: add from anywhere, edit, undo

**Why:** assignments are what students touch most, and the least forgiving part of the app. In
Courses, × deletes for good. A wrong date can't be fixed, only deleted and typed again. Adding means
scrolling to a form at the bottom of Courses. On the desktop a ticked row vanishes at once.

**What a student gets**
- **Add from anywhere:** an Add button on the desktop and in Courses, "Add an assignment" in search,
  or the `N` key. Type "Lab 5 CS 147 Fri 5pm" and the class and date fill in as you type. Either can
  be changed or cleared before saving; clearing one puts its words back in the title ("SAT prep").
- **Tap to edit:** the title, class and date of any assignment, with Today, Tomorrow and Next week.
- **Undo:** adding, finishing, moving, editing or deleting shows a small bar with Undo for six
  seconds. It waits while the pointer or keyboard is on it.
- **On phones:** swipe right to finish, left to move to tomorrow. The checkbox and edit window do the
  same things, so nobody has to swipe.
- **Motion:** a ticked row gets its check and strikethrough, holds for a moment, then folds away while
  the rows below glide up. A new row unfolds into place and glows once. With reduced motion every
  change is instant.

**Approaches considered**
1. **One shared store behind both screens (picked).** The desktop and Courses can be on screen
   together (Courses floats over the desktop), so one place owns saving, undo, the window and the
   key. Both screens draw what the server sent plus this visit's changes.
2. Give each screen its own copy: less plumbing, but two listeners for `N`, two undo bars, and the
   screens disagree until a reload.

**Calls made here**
- **Times.** The database keeps a day, not a time, and this change has no migration. "5pm" stays in
  the title, "Lab 5 (5 PM)", where the student can see it and take it out, rather than being dropped.
- **Deleting** is really done when the bar closes, or when the page is left. Undoing a delete by adding
  the item again would lose its link to Canvas and import it twice.
- **Weekdays** mean the next one after today; "Fri" typed on a Friday is a week away. Of two possible
  dates in one line the last one counts.
- **`N` can be turned off** in the add window (WCAG 2.1.4: single-key shortcuts trip up speech input).
  It does nothing while typing or while another window is open.
- The form at the bottom of Courses goes, so there is one way to add.

**Known limit:** for assignments that came from Canvas, the next sync puts Canvas's title and date back
(it already did; editing makes it easier to meet), and a deleted one is imported again. Fixing that
needs a column to remember the student's change, so it is left for a change with a migration.

## Plan

`components/assignments/`
1. `quickAdd.ts` (test first): `parseQuickAdd(text, { today, courses, skip })` →
   `{ title, courseId, dueDate }`; also `tomorrow`, `nextWeek`.
2. `store.ts` (test first, fake timers): `createAssignmentStore()` with `add`, `edit`, `move`,
   `complete`, `remove`, the undo bar, and `applyChanges(items, changes)`. Saves for one item run in
   order; a failed save goes back and says so.
3. `sampleEdits.ts` (test first): the desktop applies the sample's edits and removals, which only
   Courses did until now.
4. `AssignmentTools.tsx` (server, in the layout) → `AssignmentHost.tsx`: the window, the bar, `N`.
5. `useMotionRows.ts` and `useSwipe.ts`, used by Do next, Assignments and Courses.
6. `e2e/assignments.e2e.ts` on laptop and phone, and the add window in the accessibility scan.
