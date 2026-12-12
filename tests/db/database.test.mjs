// Stock, payments, limits, order numbers and who may read or change what: the real migrations on an in-memory Postgres.
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";
import { ADMIN, newDatabase } from "../support/database.mjs";

const PRODUCT = "00000000-0000-0000-0000-000000000001";
const HIDDEN = "00000000-0000-0000-0000-000000000002";
const SIZE = "00000000-0000-0000-0000-00000000000a";
const OTHER_SIZE = "00000000-0000-0000-0000-00000000000b";

let db;
const one = async (sql, args) => (await db.query(sql, args)).rows[0];
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const SESSION = "00000000-0000-0000-0000-0000000000aa";
const as = async (role, uid = "", session = "") =>
  db.exec(`reset role; set test.uid = '${uid}'; set test.session = '${session}'; ${role ? `set role ${role};` : ""}`);

before(async () => {
  db = await newDatabase();
  await db.exec(`
    insert into products (id, slug, name, price) values ('${PRODUCT}', 'a', 'A', 100000);
    insert into products (id, slug, name, price, is_active) values ('${HIDDEN}', 'b', 'Hidden', 100000, false);
    insert into auth.users values ('${ADMIN}');
    insert into auth.sessions values ('${SESSION}', '${ADMIN}');
  `);
});
beforeEach(async () => {
  await as("");
  await db.exec(`
    delete from orders; delete from product_variants; delete from rate_hits; delete from admin_users;
    insert into product_variants (id, product_id, size, stock) values ('${SIZE}', '${PRODUCT}', 'M', 3), ('${OTHER_SIZE}', '${PRODUCT}', 'L', 1);
  `);
});

async function newOrder(method, lines = [[SIZE, 1]]) {
  const { id } = await one(`insert into orders (customer_name, phone, address_line1, city, state, pincode, payment_method, subtotal, total)
    values ('T', '9876543210', 'x', 'x', 'x', '380001', $1, 100000, 100000) returning id`, [method]);
  for (const [variant, qty] of lines) {
    await db.query(`insert into order_items (order_id, product_id, variant_id, product_name, size, unit_price, qty)
      values ($1, $2, $3, 'A', 'M', 100000, $4)`, [id, PRODUCT, variant, qty]);
  }
  return id;
}
const confirm = async (id, pay = null) => (await one("select confirm_order($1, $2) as ok", [id, pay])).ok;
const stock = async (variant = SIZE) => (await one("select stock from product_variants where id = $1", [variant])).stock;
const order = (id) => one("select * from orders where id = $1", [id]);

describe("confirming an order", () => {
  test("an online payment counts once, even when callback and webhook both arrive", async () => {
    const id = await newOrder("online", [[SIZE, 2]]);
    assert.equal(await confirm(id, "pay_1"), true);
    assert.equal(await confirm(id, "pay_1"), false);
    assert.equal(await stock(), 1);
    assert.deepEqual([(await order(id)).status, (await order(id)).payment_status], ["placed", "paid"]);
  });
  test("an online order is never confirmed without a payment, a cash order never with one", async () => {
    await assert.rejects(confirm(await newOrder("online")), /payment id does not match/);
    await assert.rejects(confirm(await newOrder("cod"), "pay_x"), /payment id does not match/);
    assert.equal(await stock(), 3);
  });
  test("an unknown order is an error", async () => {
    await assert.rejects(confirm("00000000-0000-0000-0000-00000000dead"), /not found/);
  });
  test("a cash order without enough stock is refused whole: nothing taken, nothing placed", async () => {
    const id = await newOrder("cod", [[SIZE, 2], [OTHER_SIZE, 2]]);
    await assert.rejects(confirm(id), /out_of_stock/);
    assert.deepEqual([await stock(), await stock(OTHER_SIZE)], [3, 1]);
    assert.deepEqual([(await order(id)).status, (await order(id)).needs_attention], ["pending_payment", null]);
  });
  test("the last piece goes to the first cash order only", async () => {
    const first = await newOrder("cod", [[OTHER_SIZE, 1]]), second = await newOrder("cod", [[OTHER_SIZE, 1]]);
    assert.equal(await confirm(first), true);
    await assert.rejects(confirm(second), /out_of_stock/);
    assert.equal(await stock(OTHER_SIZE), 0);
  });
  test("a paid order without enough stock is accepted but flagged, stock never negative", async () => {
    const id = await newOrder("online", [[SIZE, 2], [OTHER_SIZE, 2]]);
    assert.equal(await confirm(id, "pay_over"), true);
    assert.equal((await order(id)).needs_attention, "oversold");
    assert.deepEqual([await stock(), await stock(OTHER_SIZE)], [1, 1]);
    const taken = await rows("select qty, stock_deducted from order_items where order_id = $1 order by variant_id", [id]);
    assert.deepEqual(taken.map((t) => t.stock_deducted), [true, false]);
  });
  test("money for a cancelled order is flagged, stock untouched", async () => {
    const id = await newOrder("online");
    await db.query("update orders set status = 'cancelled' where id = $1", [id]);
    assert.equal(await confirm(id, "pay_2"), false);
    const o = await order(id);
    assert.deepEqual([o.needs_attention, o.payment_status, o.status], ["paid_after_cancel", "paid", "cancelled"]);
    assert.equal(await stock(), 3);
  });
  test("a deleted size is flagged rather than failing the payment", async () => {
    const id = await newOrder("online");
    await db.query("delete from product_variants where id = $1", [SIZE]);
    assert.equal(await confirm(id, "pay_3"), true);
    assert.equal((await order(id)).needs_attention, "oversold");
  });
});

describe("data rules", () => {
  test("order numbers are LI- and six random characters that can't be confused", async () => {
    const numbers = [];
    for (let i = 0; i < 20; i++) numbers.push((await order(await newOrder("cod"))).order_number);
    for (const n of numbers) assert.match(n, /^LI-[2-9A-HJKMNP-Z]{6}$/, n);
    assert.equal(new Set(numbers).size, numbers.length);
  });
  test("the database refuses negative stock, wrong totals, bad phones and pincodes", async () => {
    await assert.rejects(db.query("update product_variants set stock = -1 where id = $1", [SIZE]));
    for (const [column, value] of [["total", 1], ["phone", "'123'"], ["pincode", "'000000'"], ["subtotal", 0]]) {
      const id = await newOrder("cod");
      await assert.rejects(db.exec(`update orders set ${column} = ${value} where id = '${id}'`), column);
    }
  });
  test("a product in a past order cannot be deleted", async () => {
    await newOrder("cod");
    await assert.rejects(db.query("delete from products where id = $1", [PRODUCT]));
  });
  test("two sizes of one product cannot share a name", async () => {
    await assert.rejects(db.query("insert into product_variants (product_id, size) values ($1, 'M')", [PRODUCT]));
  });
});

describe("limits", () => {
  const hit = async (key) => (await one("select hit_limit($1, 2, interval '1 hour') as over", [key])).over;
  test("count up to the limit, then refuse; separate per key; old tries stop counting", async () => {
    await as("service_role");
    assert.deepEqual([await hit("a"), await hit("a"), await hit("a"), await hit("b")], [false, false, true, false]);
    await as("");
    await db.exec("update rate_hits set at = now() - interval '2 hours' where key = 'a'");
    await as("service_role");
    assert.equal(await hit("a"), false);
  });
});

describe("the homepage layout", () => {
  const layout = async () => (await one("select home_layout from settings")).home_layout;
  test("starts as the original, and only an admin may change it", async () => {
    assert.equal(await layout(), "classic");
    await as("anon");
    assert.equal(await layout(), "classic");
    await assert.rejects(db.query("update settings set home_layout = 'studio'"), /permission denied/);
    await as("authenticated", ADMIN, SESSION);
    assert.equal((await rows("update settings set home_layout = 'studio' returning id")).length, 0);
    await as("");
    await db.exec(`insert into admin_users values ('${ADMIN}')`);
    await as("authenticated", ADMIN, SESSION);
    assert.equal((await rows("update settings set home_layout = 'studio' returning id")).length, 1);
    await assert.rejects(db.query("update settings set home_layout = repeat('x', 41)"), /check constraint/);
    await assert.rejects(db.query("update settings set home_layout = null"), /null value/);
    await db.query("update settings set home_layout = 'classic'");
  });
});

describe("order timeline and tags", () => {
  test("only an admin reads or writes the timeline, and tags are limited to ten", async () => {
    const id = await newOrder("cod");
    await as("anon");
    await assert.rejects(db.query("select * from order_events"), /permission denied/);
    await as("authenticated", ADMIN, SESSION);
    await assert.rejects(db.query("insert into order_events (order_id, message) values ($1, 'x')", [id]), /row-level security/);
    await as("");
    await db.exec(`insert into admin_users values ('${ADMIN}')`);
    await as("authenticated", ADMIN, SESSION);
    await db.query("insert into order_events (order_id, message) values ($1, 'Marked packed')", [id]);
    assert.equal((await rows("select * from order_events where order_id = $1", [id])).length, 1);
    await assert.rejects(db.query("insert into order_events (order_id, message) values ($1, '')", [id]), /check constraint/);
    await assert.rejects(db.query("update orders set tags = array['1','2','3','4','5','6','7','8','9','10','11'] where id = $1", [id]), /check constraint/);
    await db.query("update orders set tags = array['gift'] where id = $1", [id]);
  });
});

describe("orders typed in by hand, and returns", () => {
  const asAdmin = async () => {
    await as("");
    await db.exec(`insert into admin_users values ('${ADMIN}') on conflict do nothing`);
    await as("authenticated", ADMIN, SESSION);
  };
  const manual = (lines, payment = "cod", shipping = 8000) => one(
    `select create_manual_order('Asha', '9876543210', '12 Road', '', 'Surat', 'Gujarat', '395001', '', $1, $2, $3::jsonb) as id`,
    [payment, shipping, JSON.stringify(lines)]);

  test("only an admin may place one", async () => {
    await as("authenticated", ADMIN, SESSION); // signed in, but not an admin
    await assert.rejects(manual([{ variant_id: SIZE, qty: 1 }]), /not allowed/);
    await as("anon");
    await assert.rejects(manual([{ variant_id: SIZE, qty: 1 }]), /permission denied/);
  });
  test("takes stock, prices from the product and sets payment from how it was paid", async () => {
    await asAdmin();
    const { id } = await manual([{ variant_id: SIZE, qty: 2 }]);
    await as("");
    const o = await order(id);
    assert.deepEqual([o.status, o.payment_status, o.payment_method, o.subtotal, o.total], ["placed", "cod_pending", "cod", 200000, 208000]);
    assert.equal(await stock(), 1);
    assert.equal((await one("select stock_deducted, unit_price from order_items where order_id = $1", [id])).stock_deducted, true);
    await asAdmin();
    const paid = await manual([{ variant_id: OTHER_SIZE, qty: 1, unit_price: 90000 }], "paid", 0);
    await as("");
    const p = await order(paid.id);
    assert.deepEqual([p.payment_status, p.payment_method, p.total], ["paid", "online", 90000]);
    assert.match(p.order_number, /^LI-/);
  });
  test("refuses to sell what is not there, and changes nothing", async () => {
    await asAdmin();
    await assert.rejects(manual([{ variant_id: OTHER_SIZE, qty: 1 }, { variant_id: SIZE, qty: 4 }]), /out_of_stock/);
    await assert.rejects(manual([{ variant_id: SIZE, qty: 0 }]), /bad line/);
    await assert.rejects(manual([{ variant_id: "00000000-0000-0000-0000-0000000000ee", qty: 1 }]), /bad line/);
    await assert.rejects(manual([]), /bad lines/);
    await as("");
    assert.equal(await stock(), 3);
    assert.equal(await stock(OTHER_SIZE), 1);
    assert.equal((await rows("select 1 from orders")).length, 0);
  });

  async function delivered() {
    await asAdmin();
    const { id } = await manual([{ variant_id: SIZE, qty: 2 }], "paid", 0);
    await as("");
    await db.query("update orders set status = 'delivered' where id = $1", [id]);
    const item = (await one("select id from order_items where order_id = $1", [id])).id;
    await asAdmin();
    return { id, item };
  }
  const ret = (id, lines, { kind = "return", refund = 0, restock = true } = {}) =>
    one("select record_return($1, $2, 'too small', $3, $4, $5::jsonb) as id", [id, kind, refund, restock, JSON.stringify(lines)]);

  test("a return puts stock back once, never more than was bought, and writes the timeline", async () => {
    const { id, item } = await delivered();
    await ret(id, [{ item_id: item, qty: 1 }], { refund: 50000 });
    await as("");
    assert.equal(await stock(), 2); // 3 - 2 + 1
    assert.equal((await one("select returned_qty from order_items where id = $1", [item])).returned_qty, 1);
    assert.match((await one("select message from order_events where message like 'Return%'")).message, /Return recorded: 1 piece, back in stock, refund ₹500/);
    await asAdmin();
    await assert.rejects(ret(id, [{ item_id: item, qty: 2 }]), /too many/);
    await ret(id, [{ item_id: item, qty: 1 }], { restock: false });
    await as("");
    assert.equal(await stock(), 2);
  });
  test("refunds are capped by what is left, and only a delivered order has returns", async () => {
    const { id, item } = await delivered();
    await assert.rejects(ret(id, [{ item_id: item, qty: 1 }], { refund: 200001 }), /refund too large/);
    await ret(id, [{ item_id: item, qty: 1 }], { refund: 150000 });
    await assert.rejects(ret(id, [{ item_id: item, qty: 1 }], { refund: 60000 }), /refund too large/);
    await as("");
    await db.query("update orders set status = 'shipped' where id = $1", [id]);
    await asAdmin();
    await assert.rejects(ret(id, [{ item_id: item, qty: 1 }]), /not delivered/);
  });
  test("a non-admin cannot record or read returns", async () => {
    const { id, item } = await delivered();
    await as("");
    await db.exec("delete from admin_users");
    await as("authenticated", ADMIN, SESSION);
    await assert.rejects(ret(id, [{ item_id: item, qty: 1 }]), /not allowed/);
    assert.equal((await rows("select * from order_returns")).length, 0);
  });
});

describe("customers", () => {
  const place = async (phone, name, total, status = "placed", payment = "paid") => one(
    `insert into orders (customer_name, phone, address_line1, city, state, pincode, payment_method, payment_status, status, subtotal, total)
     values ($2, $1, 'x', 'Surat', 'x', '380001', 'online', $5, $4, $3, $3) returning id`, [phone, name, total, status, payment]);

  test("are worked out from orders by mobile number: latest name, placed orders only, money spent", async () => {
    await place("9876543210", "Asha", 100000);
    await place("9876543210", "Asha Patel", 50000);
    await place("9876543210", "Asha Patel", 70000, "cancelled");
    await place("9876543210", "Asha Patel", 30000, "delivered", "refunded");
    await place("9876543210", "Asha Patel", 90000, "pending_payment", "pending");
    await place("9123456780", "Meena", 20000, "cancelled");
    await as("authenticated", ADMIN, SESSION);
    await db.exec("reset role; insert into admin_users values ('" + ADMIN + "') on conflict do nothing");
    await as("authenticated", ADMIN, SESSION);
    const all = await rows("select * from customer_summary order by phone");
    assert.equal(all.length, 2); // an unpaid attempt is not a customer on its own
    const asha = all.find((c) => c.phone === "9876543210");
    assert.deepEqual([asha.orders, asha.spent, asha.city], [2, 150000, "Surat"]);
    assert.match(asha.name, /^Asha/);
    assert.deepEqual([all.find((c) => c.phone === "9123456780").orders, all.find((c) => c.phone === "9123456780").spent], [0, 0]);
  });
  test("notes and tags are kept per number and show in the summary; only an admin sees any of it", async () => {
    await place("9876543210", "Asha", 100000);
    await as("");
    await db.exec(`insert into admin_users values ('${ADMIN}') on conflict do nothing`);
    await as("authenticated", ADMIN, SESSION);
    await db.query("insert into customers (phone, notes, tags) values ('9876543210', 'likes cotton', array['vip'])");
    const c = await one("select notes, tags from customer_summary where phone = '9876543210'");
    assert.deepEqual([c.notes, c.tags], ["likes cotton", ["vip"]]);
    await assert.rejects(db.query("insert into customers (phone) values ('12345')"), /check constraint/);
    await assert.rejects(db.query("insert into customers (phone, tags) values ('9000000000', array['1','2','3','4','5','6','7','8','9','10','11'])"), /check constraint/);
    await as("");
    await db.exec("delete from admin_users");
    await as("authenticated", ADMIN, SESSION);
    assert.equal((await rows("select * from customer_summary")).length, 0);
    assert.equal((await rows("select * from customers")).length, 0);
    await as("anon");
    await assert.rejects(db.query("select * from customer_summary"), /permission denied/);
  });
});

describe("stock history", () => {
  const adjust = (mode, amount, reason = "") => one("select adjust_stock($1, $2, $3, $4) as v", [SIZE, mode, amount, reason]);
  const log = () => rows("select change, stock_after, reason from stock_events order by created_at, id");
  const asAdmin = async () => {
    await as("");
    await db.exec(`insert into admin_users values ('${ADMIN}') on conflict do nothing`);
    await as("authenticated", ADMIN, SESSION);
  };

  test("every change is logged, whoever made it: a sale takes stock, a manual change carries its reason", async () => {
    await as("");
    await db.exec("delete from stock_events");
    await confirm(await newOrder("cod", [[SIZE, 2]])); // 3 -> 1
    await asAdmin();
    assert.equal((await adjust("add", 5, "Received from tailor")).v, 6);
    assert.equal((await adjust("set", 4)).v, 4);
    await as("");
    assert.deepEqual(await log(), [
      { change: -2, stock_after: 1, reason: null },
      { change: 5, stock_after: 6, reason: "Received from tailor" },
      { change: -2, stock_after: 4, reason: "Manual adjustment" },
    ]);
  });
  test("a change of nothing is not logged, nor is a size rename", async () => {
    await as("");
    await db.exec("delete from stock_events");
    await db.exec(`update product_variants set stock = stock where id = '${SIZE}'; update product_variants set size = 'M2' where id = '${SIZE}'`);
    assert.equal((await log()).length, 0);
    await db.exec(`update product_variants set size = 'M' where id = '${SIZE}'`);
  });
  test("stock can never go below zero, and only an admin may adjust or read the log", async () => {
    await asAdmin();
    await assert.rejects(adjust("add", -99), /below zero/);
    await assert.rejects(adjust("set", -1), /below zero/);
    await assert.rejects(adjust("twist", 1), /bad mode/);
    await assert.rejects(one("select adjust_stock('00000000-0000-0000-0000-0000000000ee', 'add', 1, '') as v"), /unknown size/);
    await as("");
    await db.exec("delete from admin_users");
    await as("authenticated", ADMIN, SESSION);
    await assert.rejects(adjust("add", 1), /not allowed/);
    assert.equal((await rows("select * from stock_events")).length, 0);
    await as("anon");
    await assert.rejects(adjust("add", 1), /permission denied/);
    await assert.rejects(db.query("select * from stock_events"), /permission denied/);
  });
});

describe("staff and shipping settings", () => {
  test("the app cannot remove the last admin, but can remove another once there are two", async () => {
    const OTHER = "00000000-0000-0000-0000-0000000000ee";
    await as("");
    await db.exec(`delete from admin_users; insert into auth.users values ('${OTHER}') on conflict do nothing; insert into admin_users values ('${ADMIN}')`);
    await as("service_role");
    await assert.rejects(db.exec(`delete from admin_users where user_id = '${ADMIN}'`), /at least one admin/);
    await as("");
    await db.exec(`insert into admin_users values ('${OTHER}')`);
    await as("service_role");
    await db.exec(`delete from admin_users where user_id = '${OTHER}'`);
    assert.equal((await rows("select 1 from admin_users")).length, 1);
  });
  test("state fees must be an object and the GST rate between 0 and 28", async () => {
    await as("");
    await assert.rejects(db.exec("update settings set state_fees = '[1]'"), /check constraint/);
    await assert.rejects(db.exec("update settings set gst_rate = 29"), /check constraint/);
    await db.exec(`update settings set state_fees = '{"Kerala": 12000}', gst_rate = 12`);
    await as("anon");
    assert.deepEqual((await rows("select state_fees, gst_rate from settings"))[0], { state_fees: { Kerala: 12000 }, gst_rate: 12 });
  });
});

describe("blog posts", () => {
  const add = (slug, published) => db.query(
    "insert into posts (slug, title, description, category, author, published_on, published, body) values ($1, 'T', 'D', 'C', 'A', '2026-12-14', $2, 'text')", [slug, published]);

  test("visitors read only published posts, but can see which addresses are taken; only an admin writes", async () => {
    await as("");
    await db.exec("delete from posts; delete from admin_users");
    await add("live", true);
    await add("secret", false);
    await as("anon");
    assert.deepEqual((await rows("select slug from posts")).map((r) => r.slug), ["live"]);
    assert.deepEqual((await rows("select slug from post_slugs order by slug")).map((r) => r.slug), ["live", "secret"]);
    await assert.rejects(add("x", true), /permission denied/);
    await as("authenticated", ADMIN, SESSION);
    await assert.rejects(add("x", true), /row-level security/);
    await as("");
    await db.exec(`insert into admin_users values ('${ADMIN}')`);
    await as("authenticated", ADMIN, SESSION);
    assert.equal((await rows("select slug from posts")).length, 2);
    await add("mine", false);
    await assert.rejects(add("Bad Slug", true), /check constraint/);
    await assert.rejects(add("mine", true), /duplicate key/);
    await assert.rejects(db.query("update posts set published_on = 'tomorrow' where slug = 'mine'"), /check constraint/);
  });
});

describe("who can do what", () => {
  const privateTables = ["orders", "order_items", "order_events", "order_returns", "customers", "customer_summary", "stock_events", "private_settings", "admin_users", "rate_hits"];
  test("a visitor sees active products only and nothing private", async () => {
    const id = await newOrder("cod");
    await as("anon");
    assert.equal((await rows("select * from products")).length, 1);
    assert.equal((await rows("select * from settings")).length, 1);
    assert.equal((await rows("select * from product_variants")).length, 2);
    for (const table of privateTables) await assert.rejects(db.query(`select * from ${table}`), /permission denied/, table);
    for (const sql of [
      "select is_admin()", "select hit_limit('x', 1, interval '1 hour')", `select confirm_order('${id}', 'x')`,
      "update products set price = 1", "delete from product_variants", "insert into categories (name, slug) values ('x', 'x')",
      "update settings set shop_name = 'x'", "select new_order_number()",
    ]) await assert.rejects(db.query(sql), /permission denied/, sql);
  });
  test("a signed-in user who is not an admin gets nothing extra", async () => {
    await newOrder("cod");
    await as("authenticated", ADMIN);
    assert.equal((await rows("select * from orders")).length, 0);
    assert.equal((await rows("update products set price = 1 returning id")).length, 0);
    assert.equal((await rows("select * from private_settings")).length, 0);
    await assert.rejects(db.query("insert into admin_users values (auth.uid())"), /permission denied/);
    await assert.rejects(db.query("insert into products (slug, name, price) values ('z', 'z', 1)"));
    await assert.rejects(db.query("insert into storage.objects (bucket_id) values ('product-images')"));
  });
  test("an admin sees orders, edits the shop and uploads photos", async () => {
    await newOrder("cod");
    await db.exec(`insert into admin_users values ('${ADMIN}')`);
    await as("authenticated", ADMIN, SESSION);
    assert.equal((await rows("select * from orders")).length, 1);
    assert.equal((await rows("select * from products")).length, 2);
    assert.equal((await rows("update settings set shop_name = 'Look In' returning id")).length, 1);
    await db.query("insert into storage.objects (bucket_id) values ('product-images')");
    await assert.rejects(db.query("insert into storage.objects (bucket_id) values ('other-bucket')"));
    await assert.rejects(db.query("select confirm_order('00000000-0000-0000-0000-00000000dead')"), /permission denied/);
  });
  test("signing out ends an admin's powers at once, even for a copy of the sign-in token", async () => {
    await newOrder("cod");
    await db.exec(`insert into admin_users values ('${ADMIN}')`);
    const sees = async (session) => {
      await as("authenticated", ADMIN, session);
      return [(await one("select is_admin() as ok")).ok, (await rows("select * from orders")).length];
    };
    assert.deepEqual(await sees(SESSION), [true, 1]);
    assert.deepEqual(await sees(""), [false, 0]);
    await as("");
    await db.exec("delete from auth.sessions");
    assert.deepEqual(await sees(SESSION), [false, 0]);
    await as("");
    await db.exec(`insert into auth.sessions values ('${SESSION}', '${ADMIN}')`);
  });
});
