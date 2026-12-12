// Spreadsheet export: quoting, and cells that would run as formulas.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { csv } from "../../src/lib/csv.ts";
import { parseTags } from "../../src/lib/orders.ts";

describe("csv", () => {
  test("quotes commas, quotes and line breaks", () => {
    assert.equal(csv([["a,b", 'say "hi"', "two\nlines", 5]]), '"a,b","say ""hi""","two\nlines",5\r\n');
  });
  test("a text cell that would run as a formula is made plain text", () => {
    assert.equal(csv([["=SUM(1)", "+91", "-1", "@a", "fine"]]), "'=SUM(1),'+91,'-1,'@a,fine\r\n");
    assert.equal(csv([['=HYPERLINK("x")']]), '"\'=HYPERLINK(""x"")"\r\n');
  });
  test("numbers stay numbers, even negative ones", () => {
    assert.equal(csv([[-5, 0]]), "-5,0\r\n");
  });
});

describe("tags", () => {
  test("trimmed, no empties or repeats, at most 10 of 24 letters", () => {
    assert.deepEqual(parseTags(" gift , VIP,,gift, vip "), ["gift", "VIP", "vip"]);
    assert.equal(parseTags(Array.from({ length: 15 }, (_, i) => `t${i}`).join(",")).length, 10);
    assert.equal(parseTags("x".repeat(40))[0].length, 24);
  });
});
