-- Orders the owner types in by hand (a WhatsApp sale), and returns / exchanges recorded against a delivered order.
-- Both are database functions so stock and totals change together or not at all. Only an admin may call them.

alter table public.order_items
  add column returned_qty int not null default 0,
  add constraint order_items_returned_qty check (returned_qty between 0 and qty);

create table public.order_returns (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders on delete cascade,
  kind          text not null check (kind in ('return', 'exchange')),
  reason        text not null default '' check (char_length(reason) <= 300),
  refund_amount int  not null default 0 check (refund_amount >= 0), -- paise; a note of what is owed back, not a payment
  restocked     boolean not null,
  created_at    timestamptz not null default now()
);
create index on public.order_returns (order_id);
alter table public.order_returns enable row level security;
create policy admin_all on public.order_returns for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.order_returns from anon, authenticated;
grant select on public.order_returns to authenticated; -- written only through record_return
grant all on public.order_returns to service_role;

/**
 * p_lines: [{"variant_id": uuid, "qty": int, "unit_price": int (paise, optional: the product's price if left out)}]
 * p_payment: 'cod' (cash due on delivery) or 'paid' (already paid outside the shop, by UPI or bank)
 * Refuses with 'out_of_stock' rather than selling what is not there.
 */
create function public.create_manual_order(
  p_customer_name text, p_phone text, p_address_line1 text, p_address_line2 text, p_city text, p_state text,
  p_pincode text, p_notes text, p_payment text, p_shipping int, p_lines jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  line record;
  v public.product_variants;
  prod public.products;
  order_id uuid;
  subtotal int;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_payment not in ('cod', 'paid') then raise exception 'bad payment'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'bad lines';
  end if;

  -- every line must be a known size and a sensible quantity
  if exists (
    select 1 from jsonb_array_elements(p_lines) x
    where (x->>'qty')::int is null or (x->>'qty')::int not between 1 and 20
       or not exists (select 1 from public.product_variants pv where pv.id = (x->>'variant_id')::uuid)
  ) then raise exception 'bad line'; end if;

  select sum(coalesce(nullif(x->>'unit_price', '')::int, p.price) * (x->>'qty')::int) into subtotal
    from jsonb_array_elements(p_lines) x
    join public.product_variants pv on pv.id = (x->>'variant_id')::uuid
    join public.products p on p.id = pv.product_id;

  insert into public.orders (customer_name, phone, address_line1, address_line2, city, state, pincode, notes,
                             payment_method, payment_status, status, subtotal, shipping_fee, total, admin_notes)
    values (p_customer_name, p_phone, p_address_line1, coalesce(p_address_line2, ''), p_city, p_state, p_pincode, coalesce(p_notes, ''),
            case when p_payment = 'cod' then 'cod' else 'online' end,
            case when p_payment = 'cod' then 'cod_pending' else 'paid' end,
            'placed', subtotal, p_shipping, subtotal + p_shipping,
            'Placed by hand' || case when p_payment = 'paid' then ', paid outside the shop' else '' end)
    returning id into order_id;

  -- in variant order, so two orders at once cannot wait on each other
  for line in
    select (x->>'variant_id')::uuid as variant_id, (x->>'qty')::int as qty, nullif(x->>'unit_price', '')::int as unit_price
    from jsonb_array_elements(p_lines) x order by 1
  loop
    select * into v from public.product_variants where id = line.variant_id for update;
    select * into prod from public.products where id = v.product_id;
    if v.stock < line.qty then raise exception 'out_of_stock: % %', prod.name, v.size; end if;
    update public.product_variants set stock = stock - line.qty where id = v.id;
    insert into public.order_items (order_id, product_id, variant_id, product_name, size, colour_name, image_path, unit_price, qty, stock_deducted)
      values (order_id, prod.id, v.id, prod.name, v.size, prod.colour_name,
              (select storage_path from public.product_images where product_id = prod.id order by position limit 1),
              coalesce(line.unit_price, prod.price), line.qty, true);
  end loop;

  insert into public.order_events (order_id, message) values (order_id, 'Placed by hand');
  return order_id;
end $$;

/**
 * p_lines: [{"item_id": uuid, "qty": int}] from this order's items. Only a delivered order can have returns:
 * a cancelled one is restocked by the cancel itself. p_refund is paise, and never more than is still unrefunded.
 */
create function public.record_return(
  p_order_id uuid, p_kind text, p_reason text, p_refund int, p_restock boolean, p_lines jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  line record;
  item public.order_items;
  pieces int := 0;
  return_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_kind not in ('return', 'exchange') then raise exception 'bad kind'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'bad lines'; end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order not found'; end if;
  if o.status <> 'delivered' then raise exception 'not delivered'; end if;
  if p_refund < 0 or p_refund > o.total - coalesce((select sum(refund_amount) from public.order_returns where order_id = p_order_id), 0) then
    raise exception 'refund too large';
  end if;

  for line in select (x->>'item_id')::uuid as item_id, (x->>'qty')::int as qty from jsonb_array_elements(p_lines) x order by 1 loop
    select * into item from public.order_items where id = line.item_id and order_id = p_order_id for update;
    if not found then raise exception 'unknown item'; end if;
    if line.qty is null or line.qty < 1 or item.returned_qty + line.qty > item.qty then raise exception 'too many'; end if;
    update public.order_items set returned_qty = returned_qty + line.qty where id = item.id;
    -- the size may have been removed since (variant_id is then null)
    if p_restock and item.variant_id is not null and item.stock_deducted then
      update public.product_variants set stock = stock + line.qty where id = item.variant_id;
    end if;
    pieces := pieces + line.qty;
  end loop;

  insert into public.order_returns (order_id, kind, reason, refund_amount, restocked)
    values (p_order_id, p_kind, coalesce(p_reason, ''), p_refund, p_restock) returning id into return_id;
  insert into public.order_events (order_id, message) values (p_order_id,
    format('%s recorded: %s %s%s%s', initcap(p_kind), pieces, case when pieces = 1 then 'piece' else 'pieces' end,
           case when p_restock then ', back in stock' else '' end,
           case when p_refund > 0 then format(', refund ₹%s', trim(to_char(p_refund / 100.0, 'FM99,99,999.00'))) else '' end));
  return return_id;
end $$;

revoke execute on function public.create_manual_order(text, text, text, text, text, text, text, text, text, int, jsonb) from public, anon;
revoke execute on function public.record_return(uuid, text, text, int, boolean, jsonb) from public, anon;
grant  execute on function public.create_manual_order(text, text, text, text, text, text, text, text, text, int, jsonb) to authenticated, service_role;
grant  execute on function public.record_return(uuid, text, text, int, boolean, jsonb) to authenticated, service_role;
