-- Canvas calendar feed import.
-- Each student can save their private Canvas calendar feed link; assignments from it are copied
-- into syllabus-todo-items, keyed by the Canvas id so a re-sync updates them instead of duplicating.
-- Depends on 20261127020000_syllabus_tracker_rls.sql (tables, private.syllabus_force_user_id).

alter table public."syllabus-todo-items"
  add column if not exists canvas_uid text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'syllabus_todo_items_user_canvas_uid_key'
  ) then
    -- Manual assignments have no canvas_uid; NULLs never conflict, so they are unaffected.
    alter table public."syllabus-todo-items"
      add constraint syllabus_todo_items_user_canvas_uid_key unique (user_id, canvas_uid);
  end if;
end;
$$;

-- The feed link works like a password for the student's calendar: only its owner can read it.
create table if not exists public."canvas-feeds" (
  user_id uuid primary key references auth.users (id) on delete cascade,
  feed_url text not null check (char_length(feed_url) <= 500),
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public."canvas-feeds" enable row level security;
alter table public."canvas-feeds" force row level security;

revoke all on table public."canvas-feeds" from public, anon;
grant select, insert, update, delete on table public."canvas-feeds" to authenticated;

drop trigger if exists syllabus_force_user_id on public."canvas-feeds";
create trigger syllabus_force_user_id
  before insert or update on public."canvas-feeds"
  for each row
  execute function private.syllabus_force_user_id();

drop policy if exists "canvas feeds select own" on public."canvas-feeds";
create policy "canvas feeds select own"
  on public."canvas-feeds"
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "canvas feeds insert own" on public."canvas-feeds";
create policy "canvas feeds insert own"
  on public."canvas-feeds"
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "canvas feeds update own" on public."canvas-feeds";
create policy "canvas feeds update own"
  on public."canvas-feeds"
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "canvas feeds delete own" on public."canvas-feeds";
create policy "canvas feeds delete own"
  on public."canvas-feeds"
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
