-- Customers are the people behind orders, found by mobile number. Only what the owner adds (notes, tags) is stored;
-- the rest (names, order counts, money spent) is worked out from the orders by this view, so it is always current.
create table public.customers (
  phone      text primary key check (phone ~ '^[6-9][0-9]{9}$'),
  notes      text not null default '' check (char_length(notes) <= 1000),
  tags       text[] not null default '{}' check (cardinality(tags) <= 10),
  updated_at timestamptz not null default now()
);
alter table public.customers enable row level security;
create policy admin_all on public.customers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.customers from anon, authenticated;
grant select, insert, update on public.customers to authenticated;
grant all on public.customers to service_role;

-- An order counts once it is placed and not cancelled or refunded. security_invoker: the view reads orders as the
-- person asking, so only an admin sees anything.
create view public.customer_summary with (security_invoker = true) as
select
  o.phone,
  (array_agg(o.customer_name order by o.created_at desc))[1] as name,
  (array_agg(o.email order by o.created_at desc) filter (where o.email is not null and o.email <> ''))[1] as email,
  (array_agg(o.city order by o.created_at desc))[1] as city,
  (count(*) filter (where o.status <> 'cancelled' and o.payment_status <> 'refunded'))::int as orders,
  (coalesce(sum(o.total) filter (where o.status <> 'cancelled' and o.payment_status <> 'refunded'), 0))::int as spent,
  min(o.created_at) as first_order,
  max(o.created_at) as last_order,
  coalesce(c.tags, '{}') as tags,
  coalesce(c.notes, '') as notes
from public.orders o
left join public.customers c on c.phone = o.phone
where o.status <> 'pending_payment'
group by o.phone, c.tags, c.notes;
revoke all on public.customer_summary from anon, authenticated;
grant select on public.customer_summary to authenticated;
grant all on public.customer_summary to service_role;
