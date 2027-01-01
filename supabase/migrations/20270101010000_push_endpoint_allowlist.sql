-- Reminder jobs POST to each saved push endpoint. A signed-in student must not be able to
-- store an arbitrary https URL, or the server would call that host. Only real browser push
-- services are allowed. Run by hand in the Supabase SQL Editor, like the other migrations.

delete from public."push-subscriptions"
where char_length(endpoint) > 1000
   or endpoint !~* '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)(:443)?/';

do $$
declare r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public."push-subscriptions"'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%endpoint%'
  loop
    execute format('alter table public."push-subscriptions" drop constraint %I', r.conname);
  end loop;
end $$;

alter table public."push-subscriptions"
  add constraint "push-subscriptions_endpoint_check"
  check (
    char_length(endpoint) <= 1000
    and endpoint ~* '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)(:443)?/'
  );
