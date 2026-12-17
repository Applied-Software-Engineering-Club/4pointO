-- The signup funnel: how many people reach each step, per day, so the club can see where people
-- drop off. Only totals are kept. No user ids, emails, IP addresses or anything else about a person;
-- the one detail besides the step is the class code on an invite link (like "CS 146").
-- Run by hand in the Supabase SQL Editor, like the other migrations. Then let yourself see the
-- numbers page (/numbers) by adding your account as an admin:
--   insert into public.funnel_admins (user_id) select id from auth.users where email = 'you@sjsu.edu';

create table if not exists public.funnel_counts (
  day date not null,
  step text not null,
  source text not null default '',
  count integer not null default 0 check (count >= 0),
  primary key (day, step, source)
);
-- No policies: nobody reads or writes the table directly. The two functions below are the only way in.
alter table public.funnel_counts enable row level security;

create table if not exists public.funnel_admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.funnel_admins enable row level security;

-- Adds one to a step for today (campus time). Anyone can call it, signed in or not; anything that
-- isn't a known step is ignored, and the source is kept only for invite steps, only if it looks
-- like a class code.
create or replace function public.count_funnel_step(p_step text, p_source text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept text := '';
begin
  if p_step not in ('visit', 'sample', 'signup', 'setup', 'return', 'invite_view', 'invite_added') then
    return;
  end if;
  if p_step in ('invite_view', 'invite_added') and coalesce(p_source, '') ~ '^[A-Z]{1,8} [0-9]{1,4}[A-Z]{0,3}$' then
    kept := p_source;
  end if;
  insert into public.funnel_counts as f (day, step, source, count)
  values ((now() at time zone 'America/Los_Angeles')::date, p_step, kept, 1)
  on conflict (day, step, source) do update set count = f.count + 1;
end;
$$;

revoke all on function public.count_funnel_step(text, text) from public;
grant execute on function public.count_funnel_step(text, text) to anon, authenticated;

-- The last `p_days` days of counts, for admins only.
create or replace function public.funnel_report(p_days integer default 30)
returns table (day date, step text, source text, count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.funnel_admins a where a.user_id = auth.uid()) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select f.day, f.step, f.source, f.count
    from public.funnel_counts f
    where f.day > (now() at time zone 'America/Los_Angeles')::date - least(greatest(p_days, 1), 366)
    order by f.day, f.step, f.source;
end;
$$;

revoke all on function public.funnel_report(integer) from public, anon;
grant execute on function public.funnel_report(integer) to authenticated;
