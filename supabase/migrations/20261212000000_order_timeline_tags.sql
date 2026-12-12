-- A timeline of what the owner did to each order, and tags the owner puts on orders to find them again.
alter table public.orders
  add column tags text[] not null default '{}' check (cardinality(tags) <= 10);

create table public.order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders on delete cascade,
  message    text not null check (char_length(message) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id, created_at);

alter table public.order_events enable row level security;
create policy admin_all on public.order_events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Supabase may grant new tables to everyone by default: start from nothing, as the first migration does.
revoke all on public.order_events from anon, authenticated;
grant select, insert on public.order_events to authenticated;
grant all on public.order_events to service_role;
