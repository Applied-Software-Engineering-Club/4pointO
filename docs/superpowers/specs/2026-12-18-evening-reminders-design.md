# Evening reminders: what's due tomorrow

**Why:** a morning reminder of what's due today often comes too late to do the work. An evening
reminder the night before gives students the evening to finish it, which is the usual reason a
planner app stays on a phone's Home Screen.

**What a student gets**
- One switch, renamed **Reminders** ("The morning of, and the evening before"), in the account menu
  and the setup offer. Anyone who already turned on morning reminders gets the evening one too.
- At about 7 PM Pacific, if something is due tomorrow:
  - **"2 due tomorrow"**: "Problem set 6 (MATH 129A) and Lab 4 (CS 147). Midterm 2 is on Friday."
  - An exam tomorrow takes the heading: **"Midterm 2 is tomorrow"**: "CS 147. Also due: Lab 4 (CS 146)."
- Nothing due tomorrow: no notification.
- The morning reminder stops looking ahead to tomorrow on a clear day (the evening one now covers
  it). It still says what's due today, an exam in the next few days, and late work.

**Approaches considered**
1. **One switch for both (picked).** One decision during setup, and almost nobody wants just one.
2. Separate morning and evening switches: more control, one more choice in setup and the menu.
3. Replace morning with evening: loses the "due today" nudge that morning gives.

**How (builder's calls)**
- `eveningReminder(tasks, today)` beside `morningReminder` in `utils/reminders/message.ts`.
- Migration `20261218120000_evening_reminders.sql`: a `last_evening_sent_on` column, and
  `evening_reminders_due` / `evening_reminders_sent` functions mirroring the morning pair (same job
  key, same task window). The user runs it by hand.
- `/api/reminders/evening` shares the morning route's sending code; `vercel.json` gets a second cron
  at `0 3 * * *` (03:00 UTC: 7 PM Pacific in winter, 8 PM in summer).
- The reminder functions are executable only by the service role
  (`20261231230000_reminder_job_service_role.sql`). The cron job uses `SUPABASE_SERVICE_ROLE_KEY`.
- Copy: the switch, the setup offer and the privacy page say "reminders" instead of "morning reminders".

**Not in scope:** choosing the time, per-class settings, email reminders.

**Goes live** once Supabase is resumed and the migration run, and the Vercel settings already
listed for morning reminders are in (the new cron appears on the next deploy).
