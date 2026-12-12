-- Shipping that differs by state, the GST rate shown on invoices, and a guard so the shop is never left with no admin.
alter table public.settings
  add column state_fees jsonb not null default '{}' check (jsonb_typeof(state_fees) = 'object'),
  add column gst_rate int not null default 5 check (gst_rate between 0 and 28);

create function public.keep_one_admin() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- only the app's own roles are held to this: the owner working in the SQL editor can still fix things by hand
  if current_user in ('service_role', 'authenticated', 'anon') and (select count(*) from public.admin_users) <= 1 then
    raise exception 'The shop must keep at least one admin';
  end if;
  return old;
end $$;
create trigger keep_one_admin before delete on public.admin_users
  for each row execute function public.keep_one_admin();
