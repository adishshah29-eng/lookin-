// What the security check of 2026-11-30 found, and the fixes for it.
import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { SECRET, resetLimits, seedProduct, signIn, sql } from "./helpers";

test.beforeEach(resetLimits);

test("pages say which sources they may load, and not what they are built with", async ({ request }) => {
  for (const path of ["/", "/checkout", "/admin/login", "/blog"]) {
    const headers = (await request.get(path)).headers();
    for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"]) {
      expect(headers["content-security-policy"], path).toContain(rule);
    }
    expect(headers["content-security-policy"], path).not.toContain("unsafe-eval");
    expect(headers["permissions-policy"], path).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers["x-powered-by"], path).toBeUndefined();
    expect(headers["access-control-allow-origin"], path).not.toBe("*");
  }
});

test("Razorpay and the shop map may load, other sites' scripts and frames may not", async ({ page }) => {
  await page.route(/https:\/\/([a-z-]+\.razorpay\.com|www\.google\.com|elsewhere\.example)\//, (route) =>
    route.fulfill(route.request().resourceType() === "script"
      ? { contentType: "application/javascript", body: `(window.__ran ??= []).push(location.host + " " + document.currentScript.src)` }
      : { contentType: "text/html", body: "<p>frame</p>" }));
  await page.goto("/checkout");
  const result = await page.evaluate(async () => {
    const blocked: string[] = [];
    document.addEventListener("securitypolicyviolation", (e) => blocked.push(`${e.effectiveDirective} ${new URL(e.blockedURI).host}`));
    const add = (tag: "script" | "iframe", src: string) => new Promise<void>((done) => {
      const element = Object.assign(document.createElement(tag), { src, onload: () => done(), onerror: () => done() });
      document.body.append(element);
      setTimeout(done, 3000);
    });
    await add("script", "https://checkout.razorpay.com/v1/checkout.js");
    await add("script", "https://elsewhere.example/steal.js");
    await add("iframe", "https://api.razorpay.com/v1/checkout/public");
    await add("iframe", "https://www.google.com/maps?q=Surat&output=embed");
    await add("iframe", "https://elsewhere.example/frame");
    return { blocked: blocked.sort(), ran: (window as unknown as { __ran?: string[] }).__ran ?? [] };
  });
  expect(result.blocked).toEqual(["frame-src elsewhere.example", "script-src-elem elsewhere.example"]);
  expect(result.ran).toHaveLength(1);
  expect(result.ran[0]).toContain("checkout.razorpay.com");
});

test("security.txt says how to report a problem", async ({ request, baseURL }) => {
  const response = await request.get("/.well-known/security.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const text = await response.text();
  expect(text).toContain(`Contact: ${baseURL}/contact`);
  const expires = Date.parse(text.match(/^Expires: (.+)$/m)![1]);
  expect(expires).toBeGreaterThan(Date.now() + 30 * 86_400_000);
  expect(expires).toBeLessThan(Date.now() + 366 * 86_400_000);
});

test("the payment address refuses a huge message without reading it all", async ({ baseURL }) => {
  const send = (body: string) => fetch(`${baseURL}/api/razorpay/webhook`, {
    method: "POST",
    headers: { "x-razorpay-signature": createHmac("sha256", SECRET.webhook).update(body).digest("hex") },
    body,
  });
  expect((await send(JSON.stringify({ event: "other", padding: "x".repeat(300_000) }))).status).toBe(413);
  // a normal message, even a roomy one, still gets through
  expect((await send(JSON.stringify({ event: "other", padding: "x".repeat(50_000) }))).status).toBe(200);
});

test("a file that only claims to be a photo is refused", async ({ page }) => {
  const id = await seedProduct("fake-photo", { M: 1 });
  await signIn(page);
  await page.goto(`/admin/products/${id}`);
  await page.waitForLoadState("networkidle");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    const picked = canvas.toDataURL("image/png").split(",")[1];
    // what an attacker can send: the page's own upload, carrying a web page where the shrunken photo should be
    HTMLCanvasElement.prototype.toBlob = (done) => done(new Blob(["<script>alert(1)</script>"], { type: "image/jpeg" }));
    return picked;
  });
  await page.locator("input[type=file]").setInputFiles({ name: "dot.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByText("That file is not a photo we can use.")).toBeVisible();
  expect(await sql(`select 1 from product_images where product_id = '${id}'`)).toHaveLength(0);
});

test("a copy of the sign-in token stops working at sign-out", async ({ page, browser, baseURL }) => {
  await signIn(page);
  const token = (await page.context().cookies(`${baseURL}/admin`)).find((c) => c.name === "li_access")!;
  const thief = await browser.newContext();
  await thief.addCookies([token]);
  const other = await thief.newPage();
  await other.goto("/admin/orders");
  await expect(other.getByRole("heading", { name: "Orders" })).toBeVisible();
  await page.getByLabel("Account").click();
  await page.getByRole("button", { name: "Sign out" }).locator("visible=true").first().click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await other.goto("/admin/orders");
  await expect(other).toHaveURL(/\/admin\/login/);
  await thief.close();
});
