// The homepage layouts the owner can choose between.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { categoryCover, type Product } from "../../src/lib/catalogue.ts";
import { isLayout, layoutId, LAYOUTS } from "../../src/lib/layouts.ts";

describe("homepage layouts", () => {
  test("the original and five others, each with its own name, words and three colours", () => {
    assert.deepEqual(LAYOUTS.map((l) => l.id), ["classic", "blockprint", "studio", "haveli", "midnight", "bazaar"]);
    assert.equal(new Set(LAYOUTS.map((l) => l.name)).size, 6);
    for (const l of LAYOUTS) {
      assert.ok(l.about.length > 20, l.id);
      assert.ok(l.swatches.length === 3 && l.swatches.every((c) => /^#[0-9a-f]{6}$/.test(c)), l.id);
    }
  });
  test("a saved choice is used", () => {
    for (const { id } of LAYOUTS) assert.equal(layoutId(id), id);
  });
  test("anything else falls back to the original, such as a database without the choice yet", () => {
    for (const value of [undefined, null, "", "Studio", "gone", 3, {}, "toString", "__proto__"]) {
      assert.equal(isLayout(value), false, String(value));
      assert.equal(layoutId(value), "classic", String(value));
    }
  });
});

describe("a category's picture", () => {
  const product = (id: string, category_id: string | null, photos: string[]) =>
    ({ id, category_id, product_images: photos.map((storage_path, position) => ({ storage_path, alt: "", position })) }) as unknown as Product;
  const list = [product("bare", "a", []), product("newest", "a", ["one.jpg", "two.jpg"]), product("older", "a", ["three.jpg"]), product("other", "b", [])];
  test("is the newest kurti in it that has a photo", () => assert.equal(categoryCover(list, "a")?.id, "newest"));
  test("is none when no kurti in it has a photo", () => {
    for (const id of ["b", "empty"]) assert.equal(categoryCover(list, id), undefined);
  });
});
