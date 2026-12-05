-- Morning reminders (web push).
-- Each browser or phone a student turns reminders on in is saved here. Once a day the reminder
-- job asks for who to remind and what's due, sends, and marks each one sent. The job has no
-- general database access: two functions below do only that, and only with the job's key.
-- Depends on 20261127020000_syllabus_tracker_rls.sql (tables, private.syllabus_force_user_id).

create table if not exists public."push-subscriptions" (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  last_sent_on date,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public."push-subscriptions" enable row level security;
alter table public."push-subscriptions" force row level security;

revoke all on table public."push-subscriptions" from public, anon;
grant select, insert, update, delete on table public."push-subscriptions" to authenticated;

drop trigger if exists syllabus_force_user_id on public."push-subscriptions";
create trigger syllabus_force_user_id
  before insert or update on public."push-subscriptions"
  for each row
  execute function private.syllabus_force_user_id();

drop policy if exists "push subscriptions select own" on public."push-subscriptions";
create policy "push subscriptions select own"
  on public."push-subscriptions" for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "push subscriptions insert own" on public."push-subscriptions";
create policy "push subscriptions insert own"
  on public."push-subscriptions" for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "push subscriptions update own" on public."push-subscriptions";
create policy "push subscriptions update own"
  on public."push-subscriptions" for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "push subscriptions delete own" on public."push-subscriptions";
create policy "push subscriptions delete own"
  on public."push-subscriptions" for delete to authenticated
  using (user_id = (select auth.uid()));

-- The job's key, stored only as a SHA-256 hash. The key itself is CRON_SECRET in Vercel.
create table if not exists private.reminder_job (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$')
);
alter table private.reminder_job enable row level security;
revoke all on table private.reminder_job from public, anon, authenticated;
insert into private.reminder_job (key_hash)
values ('f7c9fcd72f31e5d7808403ca0469692008b85cdbb035a1f09f9a6c6d58212acc')
on conflict do nothing;

create or replace function private.reminder_job_allowed(job_key text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select job_key is not null and exists (
    select 1 from private.reminder_job
    where key_hash = encode(sha256(convert_to(job_key, 'UTF8')), 'hex')
  );
$$;
revoke all on function private.reminder_job_allowed(text) from public, anon, authenticated;

-- Who still needs today's reminder, with their open work from the past week to the next two.
create or replace function public.reminders_due(job_key text, today date)
returns table (id uuid, endpoint text, p256dh text, auth text, tasks jsonb)
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  if not private.reminder_job_allowed(job_key) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select s.id, s.endpoint, s.p256dh, s.auth,
      coalesce((
        select jsonb_agg(jsonb_build_object('title', t.title, 'course', c.course_number, 'due', t.due_date) order by t.due_date)
        from public."syllabus-todo-items" t
        left join public."user-courses" c on c.id = t.course_id and c.user_id = t.user_id
        where t.user_id = s.user_id and not t.completed
          and t.due_date between today - 7 and today + 14
      ), '[]'::jsonb)
    from public."push-subscriptions" s
    where s.last_sent_on is distinct from today
    limit 2000;
end;
$$;

-- Marks reminders sent, and forgets browsers that turned notifications off or were reset.
create or replace function public.reminders_sent(job_key text, today date, sent uuid[], gone uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.reminder_job_allowed(job_key) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public."push-subscriptions" set last_sent_on = today where id = any(sent);
  delete from public."push-subscriptions" where id = any(gone);
end;
$$;

revoke all on function public.reminders_due(text, date) from public;
revoke all on function public.reminders_sent(text, date, uuid[], uuid[]) from public;
grant execute on function public.reminders_due(text, date) to anon, authenticated;
grant execute on function public.reminders_sent(text, date, uuid[], uuid[]) to anon, authenticated;
