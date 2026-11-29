// The owner saving something makes the shop's pages be rebuilt. Opening them from a link must keep working.
import { expect, test, type Page } from "@playwright/test";
import { resetLimits, signIn, visitor } from "./helpers";

const first = (page: Page, selector: string) => page.locator(selector).locator("visible=true").first();
const JOURNEYS: Record<string, [from: string, then: string]> = {
  guide: ["footer a[href='/blog']", ".post-group a[href='/blog/cotton-kurti-shrinking']"],
  "next guide": ["footer a[href='/blog']", ".post-group a"],
  product: ["#new .cards a", ".more-kurtis .cards a"],
  category: ["#categories a[href='/category/anarkali']", ".cards a"],
};

test("pages still open from links straight after the owner saves a change", async ({ page, browser }) => {
  test.setTimeout(300_000);
  await resetLimits();
  await signIn(page);
  const failures: string[] = [];
  for (const round of [1, 2, 3, 4, 5]) {
    await page.goto("/admin/settings");
    await page.getByLabel("Announcement").fill(`Round ${round}`);
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    for (const [name, clicks] of Object.entries(JOURNEYS)) {
      const reader = await visitor(browser);
      reader.page.on("pageerror", (e) => failures.push(`round ${round} ${name}: ${e.message.slice(0, 40)}`));
      await reader.page.goto("/");
      for (const selector of clicks) {
        const link = first(reader.page, selector);
        const href = await link.getAttribute("href", { timeout: 5000 }).catch(() => null);
        if (!href) { failures.push(`round ${round} ${name}: no link ${selector}`); break; }
        await link.click();
        await reader.page.waitForURL(`**${href}`);
        await reader.page.waitForTimeout(1200);
        const heading = await first(reader.page, "h1").textContent();
        if (heading?.includes("couldn’t load")) { failures.push(`round ${round} ${name}: crashed at ${href}`); break; }
        if (name === "next guide" && selector === ".post-group a") {
          const more = first(reader.page, ".more-guides a");
          await more.click();
          await reader.page.waitForTimeout(1200);
          if ((await first(reader.page, "h1").textContent())?.includes("couldn’t load")) failures.push(`round ${round} ${name}: crashed on the second guide`);
        }
      }
      await reader.context.close();
    }
  }
  expect(failures).toEqual([]);
});
