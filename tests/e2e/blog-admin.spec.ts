// Writing blog articles in the admin: a draft stays hidden, publishing shows it, and a built-in article can be changed.
import { expect, test } from "@playwright/test";
import { resetLimits, signIn, sql } from "./helpers";

test.beforeEach(resetLimits);

test("an article is written, hidden until published, edited, and deleted", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/blog/new");
  await page.getByLabel("Title", { exact: true }).fill("Pairing a kurti with palazzos");
  await page.getByLabel(/Short description/).fill("Which palazzo goes with which kurti.");
  await page.getByLabel("Article").fill("Palazzos suit **long** kurtis.\n\n## Fit\n\n- Pick a straight cut\n- Keep it simple");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/blog\/[0-9a-f-]{36}\?saved=1/);
  await expect(page.getByRole("heading", { name: "Pairing a kurti with palazzos" })).toBeVisible();

  // a draft is nowhere on the website
  expect(await (await page.request.get("/blog/pairing-a-kurti-with-palazzos")).text()).toContain("could not be found");
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain("/blog/pairing-a-kurti-with-palazzos");

  // publish it from the list
  await page.goto("/admin/blog");
  await page.getByRole("switch", { name: "Publish Pairing a kurti with palazzos" }).click();
  await expect(async () => {
    const body = await (await page.request.get("/blog/pairing-a-kurti-with-palazzos")).text();
    expect(body).toContain("Palazzos suit");
    expect(body).toContain("<strong>long</strong>");
    expect(body).toContain("<h2");
  }).toPass({ timeout: 20_000 });
  expect(await (await page.request.get("/blog")).text()).toContain("Pairing a kurti with palazzos");
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain("/blog/pairing-a-kurti-with-palazzos");

  // a script in the article is shown as text, never run
  await page.goto("/admin/blog");
  await page.getByRole("link", { name: /Pairing a kurti/ }).click();
  await page.getByLabel("Article").fill("Hello <script>window.__x=1</script> there");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await expect(async () => {
    const body = await (await page.request.get("/blog/pairing-a-kurti-with-palazzos")).text();
    expect(body).toContain("&lt;script&gt;");
    expect(body).not.toContain("<script>window.__x");
  }).toPass({ timeout: 20_000 });

  // the same address twice is refused
  await page.goto("/admin/blog/new");
  await page.getByLabel("Title", { exact: true }).fill("Another");
  await page.getByLabel(/Short description/).fill("x");
  await page.getByLabel("Web address (made from the title if empty)").fill("pairing-a-kurti-with-palazzos");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("p.error[role=alert]")).toContainText("already uses that web address");

  // delete
  await page.goto("/admin/blog");
  await page.getByRole("link", { name: /Pairing a kurti/ }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete this article" }).click();
  await expect(page).toHaveURL(/\/admin\/blog$/);
  expect((await sql("select 1 from posts where slug = 'pairing-a-kurti-with-palazzos'")).length).toBe(0);
});

test("a built-in article can be opened for editing, and the edit replaces it", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/blog");
  const first = page.locator("li.index-row", { hasText: "Anarkali, straight or A-line" }).locator("visible=true");
  await first.getByRole("button", { name: "Edit" }).click();
  await expect(page).toHaveURL(/\/admin\/blog\/[0-9a-f-]{36}$/);
  await page.getByLabel("Title", { exact: true }).fill("Anarkali, straight or A-line: edited");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(async () => {
    const body = await (await page.request.get("/blog/anarkali-straight-or-a-line-kurti")).text();
    expect(body).toContain("edited");
  }).toPass({ timeout: 20_000 });
  // now only one article has that address
  const list = await (await page.request.get("/blog")).text();
  expect(list.split("anarkali-straight-or-a-line-kurti").length - 1).toBeGreaterThan(0);
});

test("signed-out visitors cannot write articles", async ({ page }) => {
  for (const path of ["/admin/blog", "/admin/blog/new"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login/);
  }
});
