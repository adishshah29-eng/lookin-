// The shop-wide cash on delivery switch on the admin's home page.
import { expect, test } from "@playwright/test";
import { addToCart, fillCheckout, newPhone, ordersFor, resetLimits, signIn, sql, visitor } from "./helpers";

test.beforeEach(resetLimits);
test.afterEach(() => sql("update settings set cod_enabled = true"));

test("one switch closes cash on delivery everywhere, and opens it again", async ({ page, browser }) => {
  // a shopper already on checkout when the switch is thrown
  const early = await visitor(browser);
  const phone = newPhone();
  await addToCart(early.page, "indigo-a-line", "M");
  await early.page.goto("/checkout");
  await fillCheckout(early.page, phone);
  await early.page.getByText("Cash on delivery", { exact: true }).click();

  await signIn(page);
  const cod = page.getByRole("switch", { name: "Cash on delivery for the whole shop" });
  await expect(cod).toBeChecked();
  await cod.click();
  await expect(cod).not.toBeChecked();
  expect(await sql("select cod_enabled from settings")).toEqual([{ cod_enabled: false }]);

  await early.page.getByRole("button", { name: "Place cash on delivery order" }).click();
  await expect(early.page.getByText("Cash on delivery is not available right now.").first()).toBeVisible();
  expect(await ordersFor(phone)).toHaveLength(0);

  const later = await visitor(browser);
  await addToCart(later.page, "indigo-a-line", "M");
  await later.page.goto("/checkout");
  await expect(later.page.getByRole("radio", { name: /Cash on delivery/ })).toBeDisabled();
  for (const path of ["/", "/about", "/product/indigo-a-line"]) {
    await later.page.goto(path);
    await expect(later.page.locator("main").locator("visible=true").first(), path).not.toContainText(/\bCOD\b|cash on delivery available/i);
  }

  // saving other settings leaves the switch alone
  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  expect(await sql("select cod_enabled from settings")).toEqual([{ cod_enabled: false }]);

  await page.goto("/admin");
  await cod.click();
  await expect(cod).toBeChecked();
  await later.page.goto("/checkout");
  await expect(later.page.getByRole("radio", { name: /Cash on delivery/ })).toBeEnabled();
});
