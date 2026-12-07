-- Lets a signed-in student delete their own account from the Privacy page.
-- Every table that holds a student's data references auth.users with "on delete cascade"
-- (gpa-calc-user-courses, user-courses, syllabus-todo-items, syllabus-schedule-events,
-- canvas-feeds, push-subscriptions, reviews, review_votes), so removing the auth user removes
-- all of it in the same transaction.
-- Run by hand in the Supabase SQL Editor, like the other migrations.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
