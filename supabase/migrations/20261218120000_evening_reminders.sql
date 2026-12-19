-- Evening reminders (web push): what's due tomorrow, the night before.
-- Same phones and browsers as morning reminders, and the same job key. The evening run keeps its
-- own "sent today" date, so sending one never holds back the other.
-- Depends on 20261205120000_morning_reminders.sql.

alter table public."push-subscriptions" add column if not exists last_evening_sent_on date;

-- Who still needs tonight's reminder, with their open work from the past week to the next two.
create or replace function public.evening_reminders_due(job_key text, today date)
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
    where s.last_evening_sent_on is distinct from today
    limit 2000;
end;
$$;

-- Marks tonight's reminders sent, and forgets browsers that turned notifications off or were reset.
create or replace function public.evening_reminders_sent(job_key text, today date, sent uuid[], gone uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.reminder_job_allowed(job_key) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public."push-subscriptions" set last_evening_sent_on = today where id = any(sent);
  delete from public."push-subscriptions" where id = any(gone);
end;
$$;

revoke all on function public.evening_reminders_due(text, date) from public;
revoke all on function public.evening_reminders_sent(text, date, uuid[], uuid[]) from public;
grant execute on function public.evening_reminders_due(text, date) to anon, authenticated;
grant execute on function public.evening_reminders_sent(text, date, uuid[], uuid[]) to anon, authenticated;
