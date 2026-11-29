-- A cash-on-delivery order is accepted only if every item is still in stock: no money has changed hands,
-- so the customer can simply be told. A paid order is still accepted and flagged 'oversold' for the owner.
create or replace function public.confirm_order(p_order_id uuid, p_payment_id text default null)
returns boolean -- true only for the call that actually confirmed the order
language plpgsql set search_path = '' as $$
declare
  o public.orders;
  item public.order_items;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order % not found', p_order_id;
  end if;

  -- an online order is never confirmed without a payment, a COD order never with one
  if (o.payment_method = 'online') <> (p_payment_id is not null) then
    raise exception 'payment id does not match payment method of order %', p_order_id;
  end if;

  if o.status = 'cancelled' and o.payment_status = 'pending' and p_payment_id is not null then
    update public.orders
      set payment_status = 'paid', razorpay_payment_id = p_payment_id,
          needs_attention = 'paid_after_cancel'
      where id = p_order_id;
    return false;
  end if;

  if o.status <> 'pending_payment' then
    return false;
  end if;

  update public.orders
    set status = 'placed',
        payment_status = case when o.payment_method = 'online' then 'paid' else 'cod_pending' end,
        razorpay_payment_id = p_payment_id
    where id = p_order_id;

  for item in
    select * from public.order_items where order_id = p_order_id order by variant_id
  loop
    update public.product_variants
      set stock = stock - item.qty
      where id = item.variant_id and stock >= item.qty;
    if found then
      update public.order_items set stock_deducted = true where id = item.id;
    elsif o.payment_method = 'cod' then
      raise exception 'out_of_stock'; -- undoes everything above
    else
      update public.orders set needs_attention = 'oversold' where id = p_order_id;
    end if;
  end loop;

  return true;
end $$;

-- 'create or replace' keeps the old grants; said again so this file stands on its own
revoke execute on function public.confirm_order(uuid, text) from public, anon, authenticated;
grant  execute on function public.confirm_order(uuid, text) to service_role;
