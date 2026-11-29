// The blog: reading an article, and what search engines are told about it.
import { expect, test } from "@playwright/test";

const BOT = { "user-agent": "GPTBot/1.2 (+https://openai.com/gptbot)" };

test("a visitor finds the guides from the footer and reads one", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Kurti guides" }).click();
  await expect(page).toHaveURL(/\/blog$/);
  await page.getByRole("link", { name: /cotton kurtis? shrink/i }).locator("visible=true").first().click();
  await expect(page).toHaveURL(/\/blog\/cotton-kurti-shrinking$/);
  await expect(page.locator("h1").locator("visible=true")).toHaveText(/shrink/i);
  await expect(page.getByRole("navigation", { name: "More guides" }).getByRole("link")).toHaveCount(3);
});

test("an article arrives complete, with its details in structured form", async ({ request, baseURL }) => {
  const html = await (await request.get("/blog/cotton-kurti-shrinking", { headers: BOT })).text();
  const head = html.slice(0, html.indexOf("</head>"));
  expect(head).toContain(`<link rel="canonical" href="${baseURL}/blog/cotton-kurti-shrinking"`);
  const visible = html.replace(/<script\b[\s\S]*?<\/script>/g, "");
  expect(visible).toContain("Key Takeaways");
  expect(visible).toContain('href="https://www.cleanipedia.com/');
  const data = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  expect(data.find((d) => d["@type"] === "BlogPosting")).toMatchObject({ author: { name: "Look In" } });
});

// hiding drafts is checked by the unit tests: every article is published now
test("published guides are open to search, in the sitemap and in the AI summary", async ({ request }) => {
  for (const path of ["/blog", "/blog/cotton-kurti-shrinking"]) {
    const html = await (await request.get(path, { headers: BOT })).text();
    expect(html.slice(0, html.indexOf("</head>")), path).not.toContain('content="noindex');
  }
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/blog/cotton-kurti-shrinking");
  expect(await (await request.get("/llms.txt")).text()).toContain("/blog/cotton-kurti-shrinking");
});

test("an address with no article says so", async ({ page }) => {
  await page.goto("/blog/not-a-guide");
  await expect(page.getByRole("heading", { name: /isn’t available|could not be found|404/i }).first()).toBeVisible();
});
