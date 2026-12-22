# Calendar: real weeks, your classes and what's due

**Why:** a signed-in student's classes show on the desktop but never on the Calendar page, which only
lists events typed in by hand. It draws one generic week: no dates, no today, no assignments. A phone
opens on Sunday to Tuesday of a grid that scrolls sideways.

**What a student gets**
- **Real weeks,** Monday first like the desktop, with back, forward and Today, and a line at the
  current time.
- **Classes by themselves,** from the times already entered. Tapping one shows its details and lets its
  days and times be changed. Classes without times are named under the calendar, with a way to add them.
- **Due work above each day:** tick it, tap to edit, or drag it to another day.
- **On phones, one day at a time,** opening on today: the week's days across the top with dots for work
  due, then that day's list. Tap a day or swipe sideways.
- **Undo** for adding, moving, changing and deleting events and for class times, in the bar assignments use.
- **Motion:** weeks and days slide the way you're heading; what you drop settles. Instant with reduced motion.

**Approaches considered**
1. **Keep react-big-calendar for the laptop's hours, with our own day header, due row and phone view
   (picked).** Dragging and resizing events already works; the grid is only awkward on a phone.
2. Write the whole grid ourselves: full control, but dragging, resizing and overlaps would be rebuilt.
3. Keep the grid on phones and shrink it: seven columns in 380 pixels can't hold a class name.

**Calls made here**
- The view follows the space it has, not the device: a narrow window gets the day view too.
- On a phone the whole day swipes, so due work there is ticked with its checkbox, not by swiping its row.
- Finished work stays on its day, struck through; only unfinished work gets a dot.
- An event is deleted for good when the bar closes, as assignments are.
- The sample student's classes now come from their class list, like everyone else's.

**Limits without a migration**
- Events repeat every week; the window says so. One-time events need a date column.
- Classes show in every week, breaks included: the semester's dates aren't stored.
- Someone who typed classes in as events sees both, and can delete their copy.

## Plan
`apps/syllabus-tracker/frontend/calendar/`
1. `week.ts` (test first): the week around a day, its label, classes and events as blocks, the hours to draw.
2. `store.ts` (test first): events and class times, saved in order, rolled back on failure, undone
   through `assignmentStore.offer`.
3. `WeekView.tsx`, `DayView.tsx`, `DueItem.tsx`, `EventForm.tsx`, `ClassForm.tsx`, put together by `Calendar.tsx`.
4. `e2e/calendar.e2e.ts` on laptop and phone; both windows in the accessibility scan.
