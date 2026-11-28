// Checks the real Supabase project after manual setup: `npm run db:verify`.
// Read-only apart from one call that must be refused. Never prints keys.
const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: anon,
  SUPABASE_SERVICE_ROLE_KEY: service,
} = process.env;

if (!url || !anon || !service) {
  console.error("Fill in the three Supabase values in .env.local first.");
  process.exit(1);
}

async function call(path, key, init = {}) {
  // old-style keys are JWTs and also go in Authorization; new sb_ keys go in apikey only
  const headers = { apikey: key, "content-type": "application/json" };
  if (key.startsWith("eyJ")) headers.authorization = `Bearer ${key}`;
  const res = await fetch(new URL(path, url), { ...init, headers });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const refused = (r) => r.status === 401 || r.status === 403;

const checks = [
  ["visitors can read the 6 starter categories", async () => {
    const r = await call("/rest/v1/categories?select=slug", anon);
    return r.status === 200 && r.body.length === 6;
  }],
  ["visitors cannot read orders", async () =>
    refused(await call("/rest/v1/orders?select=id", anon))],
  ["visitors cannot read private settings", async () =>
    refused(await call("/rest/v1/private_settings?select=id", anon))],
  ["visitors cannot confirm an order", async () =>
    refused(await call("/rest/v1/rpc/confirm_order", anon, {
      method: "POST",
      body: JSON.stringify({ p_order_id: "00000000-0000-0000-0000-000000000000" }),
    }))],
  ["the server key works", async () => {
    const r = await call("/rest/v1/private_settings?select=id", service);
    return r.status === 200 && r.body.length === 1;
  }],
  ["an owner admin account exists", async () => {
    const r = await call("/rest/v1/admin_users?select=user_id", service);
    return r.status === 200 && r.body.length > 0;
  }],
  ["the photo storage bucket exists", async () => {
    const r = await call("/storage/v1/bucket/product-images", service);
    return r.status === 200 && r.body.public === true;
  }],
  ["public sign-up is switched off", async () => {
    const r = await call("/auth/v1/settings", anon);
    return r.body?.disable_signup === true;
  }],
];

let failed = 0;
for (const [name, check] of checks) {
  const ok = await check().catch(() => false);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}
process.exit(failed ? 1 : 0);
