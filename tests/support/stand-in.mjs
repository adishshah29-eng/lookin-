// A local stand-in for Supabase (sign-in, REST, storage) and Razorpay, on a real Postgres in memory with the
// shop's migrations, so Row Level Security and the database functions behave as they do live.
// Only for tests: nothing here talks to a real service.
import { randomUUID } from "node:crypto";
import http from "node:http";
import { ADMIN, newDatabase } from "./database.mjs";

export const VISITOR = "00000000-0000-0000-0000-0000000000ee";
export const ACCOUNTS = { admin: ["admin@example.test", "stand-in-only"], visitor: ["visitor@example.test", "stand-in-only"] };
export const SECRETS = { anon: "stand-in-anon", service: "stand-in-service", razorpayId: "rzp_test_standin", razorpaySecret: "stand-in-secret", webhook: "stand-in-webhook" };

const SEED = [
  // slug, name, category, colour, hex, price, was, sizes, cod
  ["maroon-anarkali", "Maroon festive anarkali", "anarkali", "Maroon", "#8a1230", 219900, 259900, { S: 9, M: 9, L: 0, XL: 9 }, true],
  ["mustard-set", "Mustard kurti set", "kurti-sets", "Mustard", "#e0a100", 249900, null, { XS: 9, M: 9 }, false],
  ["indigo-a-line", "Indigo A-line kurta", "a-line", "Indigo", "#1f4578", 149900, null, { M: 40, XXL: 1 }, true],
  ["red-straight", "Red straight kurta", "straight", "Red", "#b3121d", 99900, 129900, { S: 0, M: 0 }, true],
  ["navy-festive", "Navy festive kurta", "anarkali", "Navy", "#1c2552", 189900, null, { L: 9, "3XL": 9 }, false],
  ["last-one", "Last piece kurta", "straight", "Green", "#2a6b2a", 59900, null, { M: 1 }, true],
];

export async function startStandIn(port) {
  const db = await newDatabase();
  await db.exec(`insert into auth.users values ('${ADMIN}'), ('${VISITOR}'); insert into admin_users values ('${ADMIN}');`);
  const category = async (slug) => (await db.query("select id from categories where slug = $1", [slug])).rows[0].id;
  let age = 0;
  for (const [slug, name, cat, colour, hex, price, was, sizes, cod] of SEED) {
    const { id } = (await db.query(
      "insert into products (slug,name,description,fabric,care,category_id,colour_name,colour_hex,price,compare_at_price,cod_available,created_at) values ($1,$2,$3,'Cotton','Gentle wash',$4,$5,$6,$7,$8,$9, now() - ($10 || ' days')::interval) returning id",
      [slug, name, `${name}. Stand-in description.`, await category(cat), colour, hex, price, was, cod, String(age++)])).rows[0];
    let position = 0;
    for (const [size, stock] of Object.entries(sizes)) await db.query("insert into product_variants (product_id,size,stock,position) values ($1,$2,$3,$4)", [id, size, stock, position++]);
  }
  await db.exec("insert into products (slug,name,price,is_active) values ('hidden-one','Hidden kurta',100,false)");
  await db.exec("update settings set whatsapp_number = '9000000000', shipping_fee = 8000, free_shipping_threshold = 500000");

  const files = new Map(), log = [];
  // failRpc: a database function that answers with an error. loseReply: one that does its work, then the answer is lost (once).
  const control = { failRest: 0, failRazorpay: 0, failRpc: "", loseReply: "", razorpayOrders: [] };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  let issued = 0;
  const refreshTokens = new Map();
  const session = async (uid, email, sid = randomUUID()) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const refresh = `refresh-${++issued}`;
    refreshTokens.set(refresh, [uid, email, sid]);
    await asOwner("insert into auth.sessions values ($1, $2) on conflict do nothing", [sid, uid]);
    return { access_token: `${b64({ alg: "HS256" })}.${b64({ sub: uid, session_id: sid, exp, n: issued })}.standin`, refresh_token: refresh, token_type: "bearer", expires_in: 3600, expires_at: exp, user: { id: uid, email } };
  };

  const ident = (s) => { if (!/^[a-z][a-z0-9_]*$/.test(s)) throw new Error("bad name " + s); return s; };
  function where(q, args) {
    const parts = [];
    for (const [k, v] of q) {
      if (["select", "order", "limit", "offset", "columns"].includes(k) || k.includes(".")) continue;
      const param = (x) => (args.push(x), `$${args.length}`);
      let m;
      if ((m = v.match(/^(eq|neq|gte|gt|lte|lt|ilike)\.(.*)$/))) {
        const op = { eq: "=", neq: "<>", gte: ">=", gt: ">", lte: "<=", lt: "<", ilike: "ilike" }[m[1]];
        parts.push(`${ident(k)} ${op} ${param(m[2])}`);
      } else if ((m = v.match(/^cs\.(\{.*\})$/))) {
        parts.push(`${ident(k)} @> ${param(m[1])}::text[]`);
      } else if ((m = v.match(/^(not\.)?in\.\((.*)\)$/))) {
        const list = m[2].split(",").map((x) => x.replace(/^"|"$/g, "")).filter(Boolean);
        parts.push(list.length ? `${ident(k)} ${m[1] ? "not " : ""}in (${list.map(param).join(",")})` : m[1] ? "true" : "false");
      } else if (v === "not.is.null") parts.push(`${ident(k)} is not null`);
      else if (v === "is.null") parts.push(`${ident(k)} is null`);
      else throw new Error("unknown filter " + v);
    }
    return parts.length ? ` where ${parts.join(" and ")}` : "";
  }
  const orderBy = (v) => (v ? " order by " + v.split(",").map((o) => { const [c, d] = o.split("."); return `${ident(c)} ${d === "desc" ? "desc" : "asc"}`; }).join(",") : "");
  function splitSelect(s) {
    const out = []; let depth = 0, cur = "";
    for (const ch of s) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; }
    out.push(cur); return out.map((x) => x.trim()).filter(Boolean);
  }
  const CHILD_KEY = { categories: "category_id", orders: "order_id", products: "product_id" };
  async function shape(rows, table, select, q) {
    const items = splitSelect(select || "*");
    const out = [];
    for (const row of rows) {
      const shaped = {};
      for (const item of items) {
        const m = item.match(/^([a-z_]+)\((.*)\)$/);
        if (item === "*") Object.assign(shaped, row);
        else if (!m) shaped[item] = row[item];
        else if (m[1] === "categories" && table === "products") {
          const parent = row.category_id ? (await db.query("select * from categories where id = $1", [row.category_id])).rows : [];
          shaped.categories = parent.length ? (await shape(parent, "categories", m[2], q))[0] : null;
        } else {
          const key = CHILD_KEY[table];
          if (m[2] === "count") { shaped[m[1]] = (await db.query(`select count(*)::int as count from ${ident(m[1])} where ${key} = $1`, [row.id])).rows; continue; }
          const kids = (await db.query(`select * from ${ident(m[1])} where ${key} = $1${orderBy(q.get(m[1] + ".order"))}`, [row.id])).rows;
          shaped[m[1]] = await shape(kids, m[1], m[2], q);
        }
      }
      out.push(shaped);
    }
    return out;
  }
  const val = (v, column) => (column === "tags" && Array.isArray(v) ? v : v !== null && typeof v === "object" ? JSON.stringify(v) : v); // tags is the one text[] column; the rest of the arrays are jsonb
  const role = async (name, uid = "", sid = "") => db.exec(`reset role; set test.uid = '${uid}'; set test.session = '${sid}'; set role ${name};`);

  async function rest(req, url, body, who) {
    const q = url.searchParams, table = url.pathname.split("/")[3];
    await role(who.role, who.uid, who.sid);
    if (table === "rpc") {
      const fn = ident(url.pathname.split("/")[4]);
      const a = body ? JSON.parse(body) : {};
      if (fn === "confirm_order") return [200, (await db.query("select confirm_order($1, $2) as v", [a.p_order_id, a.p_payment_id ?? null])).rows[0].v];
      if (fn === "hit_limit") return [200, (await db.query("select hit_limit($1, $2, $3::interval) as v", [a.p_key, a.p_max, a.p_window])).rows[0].v];
      const ARGS = {
        create_manual_order: ["p_customer_name", "p_phone", "p_address_line1", "p_address_line2", "p_city", "p_state", "p_pincode", "p_notes", "p_payment", "p_shipping", "p_lines"],
        record_return: ["p_order_id", "p_kind", "p_reason", "p_refund", "p_restock", "p_lines"],
        adjust_stock: ["p_variant", "p_mode", "p_amount", "p_reason"],
      };
      if (ARGS[fn]) {
        const params = ARGS[fn].map((k, i) => "$" + (i + 1) + (k === "p_lines" ? "::jsonb" : ""));
        return [200, (await db.query(`select ${fn}(${params.join(",")}) as v`, ARGS[fn].map((k) => (k === "p_lines" ? JSON.stringify(a[k]) : a[k])))).rows[0].v];
      }
      if (fn === "is_admin") return [200, (await db.query("select is_admin() as v")).rows[0].v];
      return [404, { message: "no such function" }];
    }
    ident(table);
    const args = []; let rows;
    if (req.method === "GET") {
      const limit = q.get("limit") ? ` limit ${Number(q.get("limit"))}` : "";
      rows = (await db.query(`select * from ${table}${where(q, args)}${orderBy(q.get("order"))}${limit}`, args)).rows;
    } else if (req.method === "POST") {
      rows = [];
      await db.transaction(async (tx) => {
        for (const r of [].concat(JSON.parse(body))) {
          const keys = Object.keys(r).filter((x) => r[x] !== undefined);
          rows.push(...(await tx.query(`insert into ${table} (${keys.map(ident)}) values (${keys.map((_, i) => "$" + (i + 1))}) returning *`, keys.map((x) => val(r[x], x)))).rows);
        }
      });
    } else if (req.method === "PATCH") {
      const r = JSON.parse(body);
      const set = Object.keys(r).map((x) => (args.push(val(r[x], x)), `${ident(x)} = $${args.length}`)).join(",");
      rows = (await db.query(`update ${table} set ${set}${where(q, args)} returning *`, args)).rows;
    } else if (req.method === "DELETE") rows = (await db.query(`delete from ${table}${where(q, args)} returning *`, args)).rows;
    else return [405, {}];
    const data = await shape(rows, table, q.get("select"), q);
    if (req.method !== "GET" && !q.get("select")) return [req.method === "POST" ? 201 : 204, null];
    if (req.headers.accept?.includes("pgrst.object")) {
      return data.length === 1 ? [200, data[0]] : [406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${data.length} rows` }];
    }
    return [200, data];
  }

  // one database job at a time: the role is set per connection
  let queue = Promise.resolve();
  const queued = (job) => { const result = queue.then(job); queue = result.catch(() => {}); return result; };
  const asOwner = (query, args) => queued(async () => { await db.exec("reset role"); return db.query(query, args); });

  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks), url = new URL(req.url, `http://localhost:${port}`);
    const send = (status, data) => { res.writeHead(status, { "content-type": "application/json" }); res.end(status === 204 ? undefined : JSON.stringify(data)); };
    const token = req.headers.authorization?.split(" ")[1] ?? "";
    let who = { role: "anon" };
    if (token === SECRETS.service) who = { role: "service_role" };
    else if (token.endsWith(".standin")) {
      try {
        const p = JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
        if (p.exp * 1000 > Date.now()) who = { role: "authenticated", uid: p.sub, sid: p.session_id };
        else return send(401, { code: "PGRST301", message: "JWT expired" });
      } catch { return send(401, { message: "bad token" }); }
    }
    try {
      // controls for the tests
      if (url.pathname === "/__sql") return send(200, await queued(async () => { await db.exec("reset role"); return (await db.query(raw.toString())).rows; }));
      if (url.pathname === "/__control") { if (raw.length) Object.assign(control, JSON.parse(raw)); return send(200, { ...control, files: [...files.keys()], log }); }
      log.push(`${req.method} ${url.pathname}${url.search}`);
      if (log.length > 500) log.shift();

      if (url.pathname === "/v1/orders") {
        const expected = "Basic " + Buffer.from(`${SECRETS.razorpayId}:${SECRETS.razorpaySecret}`).toString("base64");
        if (req.headers.authorization !== expected) return send(401, { error: { description: "bad keys" } });
        if (control.failRazorpay > 0) { control.failRazorpay--; return send(502, { error: { description: "gateway down" } }); }
        const order = JSON.parse(raw);
        const id = `order_standin_${control.razorpayOrders.length + 1}`;
        control.razorpayOrders.push({ id, amount: order.amount, receipt: order.receipt });
        return send(200, { id, amount: order.amount });
      }
      if (url.pathname === "/auth/v1/token") {
        const body = JSON.parse(raw);
        if (url.searchParams.get("grant_type") === "refresh_token") {
          const known = refreshTokens.get(body.refresh_token);
          return known ? send(200, await session(...known)) : send(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid refresh token" });
        }
        const account = Object.entries(ACCOUNTS).find(([, [email, password]]) => email === body.email && password === body.password);
        if (!account) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
        return send(200, await session(account[0] === "admin" ? ADMIN : VISITOR, body.email));
      }
      if (url.pathname === "/auth/v1/logout") {
        if (who.sid) await asOwner("delete from auth.sessions where id = $1", [who.sid]);
        return send(204);
      }
      if (url.pathname.startsWith("/storage/v1/object/public/")) {
        const file = files.get(decodeURIComponent(url.pathname.split("product-images/")[1] ?? ""));
        res.writeHead(file ? 200 : 404, { "content-type": "image/jpeg" });
        return res.end(file);
      }
      if (url.pathname.startsWith("/storage/v1/object/")) {
        // the real bucket lets only admins write
        const isAdmin = who.uid && (await queued(async () => { await role("authenticated", who.uid, who.sid); return (await db.query("select is_admin() as v")).rows[0].v; }));
        if (!isAdmin) return send(403, { message: "new row violates row-level security policy" });
        if (req.method === "DELETE") { for (const p of JSON.parse(raw).prefixes) files.delete(p); return send(200, []); }
        const form = await new Request(url, { method: "POST", headers: req.headers, body: raw }).formData();
        const file = [...form.values()].find((v) => typeof v !== "string");
        const key = decodeURIComponent(url.pathname.split("product-images/")[1]);
        files.set(key, Buffer.from(await file.arrayBuffer()));
        return send(200, { Id: "x", Key: key });
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        if (control.failRest > 0) { control.failRest--; return send(503, { message: "database unavailable" }); }
        const fn = url.pathname.split("/rpc/")[1];
        if (fn && fn === control.failRpc) return send(503, { message: "function unavailable" });
        const answer = await queued(() => rest(req, url, raw.toString(), who));
        if (fn && fn === control.loseReply) { control.loseReply = ""; return send(503, { message: "reply lost" }); }
        return send(...answer);
      }
      send(404, {});
    } catch (e) {
      log.push(`ERR ${e.message}`);
      send(e.code === "23505" ? 409 : e.code === "42501" ? 403 : 400, { code: e.code ?? "standin", message: e.message });
    }
  });
  await new Promise((ready) => server.listen(port, ready));
  return server;
}
