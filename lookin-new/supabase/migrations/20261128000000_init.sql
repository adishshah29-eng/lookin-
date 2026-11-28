-- Look In v1 schema (SPEC.md §9, §10). All money is in paise.

create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique,
  position      int not null default 0,
  show_on_home  boolean not null default false,
  created_at    timestamptz not null default now()
);

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  name             text not null,
  description      text not null default '',
  fabric           text not null default '',
  care             text not null default '',
  fit_notes        text not null default '',
  category_id      uuid references public.categories on delete set null,
  colour_name      text not null default '',
  colour_hex       text check (colour_hex ~ '^#[0-9a-fA-F]{6}$'),
  price            int not null check (price > 0),
  compare_at_price int check (compare_at_price > price),
  size_chart       jsonb, -- null = default chart from settings
  cod_available    boolean not null default false,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on public.products (category_id);

create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products on delete cascade,
  storage_path text not null,
  alt          text not null default '',
  position     int not null default 0,
  created_at   timestamptz not null default now()
);
create index on public.product_images (product_id);

create table public.product_variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  size       text not null,
  stock      int not null default 0 check (stock >= 0),
  position   int not null default 0,
  created_at timestamptz not null default now(),
  unique (product_id, size)
);

create sequence public.order_number_seq start 1001;

create table public.orders (
  id                  uuid primary key default gen_random_uuid(),
  order_number        text not null unique default 'LI-' || nextval('public.order_number_seq'),
  customer_name       text not null,
  phone               text not null check (phone ~ '^[6-9][0-9]{9}$'),
  email               text,
  address_line1       text not null,
  address_line2       text not null default '',
  city                text not null,
  state               text not null,
  pincode             text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  notes               text not null default '',
  payment_method      text not null check (payment_method in ('online', 'cod')),
  payment_status      text not null default 'pending'
                      check (payment_status in ('pending', 'paid', 'cod_pending', 'cod_collected', 'refunded')),
  status              text not null default 'pending_payment'
                      check (status in ('pending_payment', 'placed', 'packed', 'shipped', 'delivered', 'cancelled')),
  subtotal            int not null check (subtotal > 0),
  shipping_fee        int not null default 0 check (shipping_fee >= 0),
  total               int not null check (total = subtotal + shipping_fee),
  razorpay_order_id   text unique,
  razorpay_payment_id text,
  courier_name        text not null default '',
  tracking_number     text not null default '',
  tracking_url        text not null default '',
  needs_attention     text,
  admin_notes         text not null default '',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on public.orders (phone);

create table public.order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders on delete cascade,
  product_id     uuid not null references public.products on delete restrict,
  variant_id     uuid references public.product_variants on delete set null,
  product_name   text not null,
  size           text not null,
  colour_name    text not null default '',
  image_path     text,
  unit_price     int not null check (unit_price > 0),
  qty            int not null check (qty > 0),
  stock_deducted boolean not null default false, -- so a restock only returns what was taken
  created_at     timestamptz not null default now()
);
create index on public.order_items (order_id);

create table public.admin_users (
  user_id    uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

-- Public settings: readable by every visitor, so nothing private goes here.
create table public.settings (
  id                      int primary key default 1 check (id = 1),
  shop_name               text not null default 'Look In',
  whatsapp_number         text not null default '',
  contact_phone           text not null default '',
  contact_email           text not null default '',
  shop_address            text not null default '',
  instagram_url           text not null default '',
  announcement_text       text not null default 'Easy size exchange · COD on select styles',
  service_strip           jsonb not null default
    '["Dispatch in 48 hours","Size exchange","COD on select styles","WhatsApp support"]',
  shipping_fee            int not null default 0 check (shipping_fee >= 0),
  free_shipping_threshold int check (free_shipping_threshold > 0),
  cod_enabled             boolean not null default true,
  exchange_policy         text not null default
    '[Placeholder] Size exchange within 7 days of delivery for unused items with tags.',
  size_chart              jsonb not null default
    '{"unit":"in","columns":["Bust","Waist","Hip"],"rows":[
      {"size":"XS","values":[34,30,37]},{"size":"S","values":[36,32,39]},
      {"size":"M","values":[38,34,41]},{"size":"L","values":[40,36,43]},
      {"size":"XL","values":[42,38,45]},{"size":"XXL","values":[44,40,47]},
      {"size":"3XL","values":[46,42,49]}]}'
);

create table public.private_settings (
  id                   int primary key default 1 check (id = 1),
  order_alerts_enabled boolean not null default false,
  alert_email          text not null default 'adishshah2299@gmail.com'
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- security definer: reads admin_users without needing a policy that would recurse.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
$$;

-- Called once payment is verified (online) or the order is placed (COD, p_payment_id null).
-- Safe to call twice: the browser callback and the Razorpay webhook can both arrive.
create function public.confirm_order(p_order_id uuid, p_payment_id text default null)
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
    else
      update public.orders set needs_attention = 'oversold' where id = p_order_id;
    end if;
  end loop;

  return true;
end $$;

-- Row Level Security ---------------------------------------------------------

alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.admin_users      enable row level security; -- no policies: server only
alter table public.settings         enable row level security;
alter table public.private_settings enable row level security;

create policy public_read on public.categories for select using (true);
create policy public_read on public.settings   for select using (true);
create policy public_read on public.products   for select using (is_active);
create policy public_read on public.product_images for select using (
  exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy public_read on public.product_variants for select using (
  exists (select 1 from public.products p where p.id = product_id and p.is_active));

do $$
declare t text;
begin
  foreach t in array array['categories', 'products', 'product_images', 'product_variants',
                           'orders', 'order_items', 'settings', 'private_settings']
  loop
    execute format(
      'create policy admin_all on public.%I for all to authenticated
         using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- Grants: start from nothing, then allow exactly what is needed.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select on public.categories, public.products, public.product_images,
                public.product_variants, public.settings to anon;
grant select, insert, update, delete on
  public.categories, public.products, public.product_images, public.product_variants,
  public.orders, public.order_items to authenticated;
grant select, update on public.settings, public.private_settings to authenticated;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Only server code may confirm an order.
revoke execute on function public.confirm_order(uuid, text) from public, anon, authenticated;
grant  execute on function public.confirm_order(uuid, text) to service_role;
grant  execute on function public.is_admin() to anon, authenticated, service_role;

-- Storage: public bucket, only admins write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp']);

create policy product_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()))
  with check (bucket_id = 'product-images' and (select public.is_admin()));

-- Seed ------------------------------------------------------------------------

insert into public.settings default values;
insert into public.private_settings default values;
insert into public.categories (name, slug, position, show_on_home) values
  ('Anarkali',   'anarkali',   1, true),
  ('Straight',   'straight',   2, true),
  ('A-line',     'a-line',     3, true),
  ('Kurti Sets', 'kurti-sets', 4, false),
  ('Festive',    'festive',    5, false),
  ('Daily Wear', 'daily-wear', 6, false);
