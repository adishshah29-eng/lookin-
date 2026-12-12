-- Every change to a size's stock is written to a log by the database itself, so orders, cancellations, returns,
-- product edits and manual adjustments all show up, however they happened. A change made through adjust_stock
-- carries the owner's reason; any other says only whether stock went down or up.
create table public.stock_events (
  id           uuid primary key default gen_random_uuid(),
  variant_id   uuid references public.product_variants on delete set null,
  product_name text not null,
  size         text not null,
  change       int  not null,
  stock_after  int  not null,
  reason       text check (char_length(reason) <= 100), -- null: not typed by the owner
  created_at   timestamptz not null default now()
);
create index on public.stock_events (created_at desc);
create index on public.stock_events (variant_id, created_at desc);
alter table public.stock_events enable row level security;
create policy admin_read on public.stock_events for select to authenticated using ((select public.is_admin()));
revoke all on public.stock_events from anon, authenticated;
grant select on public.stock_events to authenticated;
grant all on public.stock_events to service_role;

create function public.log_stock_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  name text;
  why text := nullif(pg_catalog.current_setting('app.stock_reason', true), '');
begin
  select p.name into name from public.products p where p.id = new.product_id;
  if tg_op = 'INSERT' then
    if new.stock = 0 then return new; end if;
    insert into public.stock_events (variant_id, product_name, size, change, stock_after, reason)
      values (new.id, coalesce(name, ''), new.size, new.stock, new.stock, coalesce(why, 'Size added'));
  elsif new.stock <> old.stock then
    insert into public.stock_events (variant_id, product_name, size, change, stock_after, reason)
      values (new.id, coalesce(name, ''), new.size, new.stock - old.stock, new.stock, why);
  end if;
  return new;
end $$;
create trigger log_stock_insert after insert on public.product_variants for each row execute function public.log_stock_change();
create trigger log_stock_update after update of stock on public.product_variants for each row execute function public.log_stock_change();

/**
 * p_mode 'add': add p_amount (negative takes away). 'set': make the stock p_amount. Never below zero.
 * Returns the new stock. Only an admin.
 */
create function public.adjust_stock(p_variant uuid, p_mode text, p_amount int, p_reason text)
returns int
language plpgsql security definer set search_path = '' as $$
declare
  v public.product_variants;
  target int;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_mode not in ('add', 'set') then raise exception 'bad mode'; end if;
  if p_amount is null or p_amount not between -100000 and 100000 then raise exception 'bad amount'; end if;
  select * into v from public.product_variants where id = p_variant for update;
  if not found then raise exception 'unknown size'; end if;
  target := case when p_mode = 'add' then v.stock + p_amount else p_amount end;
  if target < 0 then raise exception 'below zero'; end if;
  perform pg_catalog.set_config('app.stock_reason', left(coalesce(nullif(trim(p_reason), ''), 'Manual adjustment'), 100), true);
  update public.product_variants set stock = target where id = p_variant;
  perform pg_catalog.set_config('app.stock_reason', '', true);
  return target;
end $$;
revoke execute on function public.adjust_stock(uuid, text, int, text) from public, anon;
grant  execute on function public.adjust_stock(uuid, text, int, text) to authenticated, service_role;
