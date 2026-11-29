// Runs the migration in an in-memory Postgres and checks stock and access rules.
// `npm run db:check` — no Supabase project or Docker needed.
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite();
const one = async (sql) => (await db.query(sql)).rows[0];

// Minimal stand-ins for what Supabase provides.
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial, bucket_id text);
  grant usage on schema public, auth to anon, authenticated, service_role;
`);
const dir = new URL("./migrations/", import.meta.url);
for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));

await db.exec(`
  insert into products (id, slug, name, price) values
    ('00000000-0000-0000-0000-000000000001', 'a', 'A', 100000);
  insert into products (id, slug, name, price, is_active) values
    ('00000000-0000-0000-0000-000000000002', 'b', 'Hidden', 100000, false);
  insert into product_variants (id, product_id, size, stock) values
    ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'M', 3);
`);

async function newOrder(method, qty) {
  const { id } = await one(`
    insert into orders (customer_name, phone, address_line1, city, state, pincode,
                        payment_method, subtotal, total)
    values ('T', '9876543210', 'x', 'x', 'x', '380001', '${method}', 100000, 100000) returning id`);
  await db.exec(`
    insert into order_items (order_id, product_id, variant_id, product_name, size, unit_price, qty)
    values ('${id}', '00000000-0000-0000-0000-000000000001',
            '00000000-0000-0000-0000-00000000000a', 'A', 'M', 100000, ${qty})`);
  return id;
}
const confirm = async (id, pay) =>
  (await one(`select confirm_order('${id}', ${pay ? `'${pay}'` : "null"}) as ok`)).ok;
const stock = async () => (await one("select stock from product_variants")).stock;
const order = (id) => one(`select * from orders where id = '${id}'`);

// online payment: confirmed once, even when callback and webhook both arrive
const paid = await newOrder("online", 2);
await assert.rejects(confirm(paid, null), /payment id does not match/);
assert.equal(await confirm(paid, "pay_1"), true);
assert.equal(await confirm(paid, "pay_1"), false);
assert.equal(await stock(), 1);
assert.equal((await order(paid)).payment_status, "paid");
assert.equal((await order(paid)).order_number, "LI-1001");

// not enough stock: accepted but flagged, stock never negative
const over = await newOrder("cod", 2);
assert.equal(await confirm(over), true);
assert.equal((await order(over)).needs_attention, "oversold");
assert.equal((await order(over)).payment_status, "cod_pending");
assert.equal(await stock(), 1);

// money arriving for a cancelled order is flagged, stock untouched
const late = await newOrder("online", 1);
await db.exec(`update orders set status = 'cancelled' where id = '${late}'`);
assert.equal(await confirm(late, "pay_2"), false);
assert.equal((await order(late)).needs_attention, "paid_after_cancel");
assert.equal(await stock(), 1);

// limits: counted until the limit, then refused; separate per key; run as the server key, as the shop does
await db.exec("set role service_role");
const hit = async (key) => (await one(`select hit_limit('${key}', 2, interval '1 hour') as over`)).over;
assert.deepEqual([await hit("lookup:a"), await hit("lookup:a"), await hit("lookup:a"), await hit("lookup:b")], [false, false, true, false]);
await db.exec("reset role; update rate_hits set at = now() - interval '2 hours' where key = 'lookup:a'; set role service_role");
assert.equal(await hit("lookup:a"), false); // an old try no longer counts
await db.exec("reset role");

// a visitor sees active products only, and nothing private
await db.exec("set role anon");
assert.equal((await db.query("select * from products")).rows.length, 1);
assert.equal((await db.query("select * from settings")).rows.length, 1);
for (const sql of [
  "select * from orders",
  "select * from order_items",
  "select * from private_settings",
  "select * from admin_users",
  "select * from rate_hits",
  "select hit_limit('x', 1, interval '1 hour')",
  "select is_admin()",
  "update products set price = 1",
  `select confirm_order('${late}', 'x')`,
]) await assert.rejects(db.query(sql), /permission denied/, sql);

// a signed-in user who is not an admin gets nothing extra
await db.exec(`reset role;
  insert into auth.users values ('00000000-0000-0000-0000-0000000000ff');
  set role authenticated; set test.uid = '00000000-0000-0000-0000-0000000000ff';`);
assert.equal((await db.query("select * from orders")).rows.length, 0);
assert.equal((await db.query("update products set price = 1 returning id")).rows.length, 0);
await assert.rejects(db.query(`select confirm_order('${late}', 'x')`), /permission denied/);
await assert.rejects(db.query("insert into admin_users values (auth.uid())"), /permission denied/);

// an admin sees orders and can edit
await db.exec(`reset role; insert into admin_users values ('00000000-0000-0000-0000-0000000000ff');
  set role authenticated;`);
assert.equal((await db.query("select * from orders")).rows.length, 3);
assert.equal((await db.query("select * from products")).rows.length, 2);

console.log("database checks passed");
