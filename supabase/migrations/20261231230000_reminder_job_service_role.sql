-- Reminder jobs can read every student's due work and push keys. The public anon key must not
-- run them. Only the server's service role may call these functions.
-- Run by hand in the Supabase SQL Editor, like the other migrations.
-- Apply this together with the app change that uses SUPABASE_SERVICE_ROLE_KEY: the old job
-- used the anon key, and the new job needs this grant.
-- Then rotate CRON_SECRET in Vercel and replace the hash in private.reminder_job. Do not
-- commit the new secret or its hash.

revoke all on function public.reminders_due(text, date) from public, anon, authenticated;
revoke all on function public.reminders_sent(text, date, uuid[], uuid[]) from public, anon, authenticated;
revoke all on function public.evening_reminders_due(text, date) from public, anon, authenticated;
revoke all on function public.evening_reminders_sent(text, date, uuid[], uuid[]) from public, anon, authenticated;

grant execute on function public.reminders_due(text, date) to service_role;
grant execute on function public.reminders_sent(text, date, uuid[], uuid[]) to service_role;
grant execute on function public.evening_reminders_due(text, date) to service_role;
grant execute on function public.evening_reminders_sent(text, date, uuid[], uuid[]) to service_role;
