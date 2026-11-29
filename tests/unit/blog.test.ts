// The blog: reading article files, turning them into safe HTML, hiding drafts, and checking every article.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { blogPostingJsonLd, headings, parsePost, readingMinutes, renderMarkdown, visiblePosts } from "../../src/lib/blog.ts";

const file = (front: string, body = "Words.") => `---\n${front}\n---\n\n${body}\n`;
const FRONT = 'title: "A title"\ndescription: "What it covers."\ndate: "2026-11-29"\nauthor: "Look In"\ncategory: "Care"';

describe("article files", () => {
  test("reads the details and the body", () => {
    const p = parsePost("a-title", file(`${FRONT}\npublished: true`));
    assert.deepEqual([p.slug, p.title, p.category, p.published, p.body.trim()], ["a-title", "A title", "Care", true, "Words."]);
  });
  test("is a draft unless it says published: true", () => {
    for (const extra of ["", "\npublished: false", '\npublished: "yes"']) assert.equal(parsePost("a", file(FRONT + extra)).published, false);
  });
  test("works with Windows line endings", () => assert.equal(parsePost("a", file(FRONT).replace(/\n/g, "\r\n")).title, "A title"));
  test("refuses a file with a missing detail, naming it", () => {
    assert.throws(() => parsePost("broken", file('title: "Only a title"')), /broken.*description/);
    assert.throws(() => parsePost("bare", "no front matter"), /bare/);
  });
  test("drafts are hidden unless asked for, newest first", () => {
    const post = (slug: string, date: string, published: boolean) => ({ ...parsePost(slug, file(FRONT)), date, published });
    const all = [post("old", "2026-01-01", true), post("draft", "2026-03-01", false), post("new", "2026-02-01", true)];
    assert.deepEqual(visiblePosts(all, false).map((p) => p.slug), ["new", "old"]);
    assert.deepEqual(visiblePosts(all, true).map((p) => p.slug), ["draft", "new", "old"]);
  });
  test("reading time is at least a minute", () => {
    assert.equal(readingMinutes("short"), 1);
    assert.equal(readingMinutes("word ".repeat(660)), 3);
  });
  test("search engines get the article's details", () => {
    const d = blogPostingJsonLd(parsePost("a-title", file(FRONT)), "https://shop.example", "Look In");
    assert.equal(d["@type"], "BlogPosting");
    assert.equal(d.url, "https://shop.example/blog/a-title");
    assert.deepEqual([d.headline, d.datePublished, d.author.name], ["A title", "2026-11-29", "Look In"]);
  });
});

describe("markdown", () => {
  test("headings, paragraphs, lists and bold", () => {
    const html = renderMarkdown("## One\n\nSome **bold** text\nacross two lines.\n\n### Two\n\n- a\n- b\n\n1. c\n2. d");
    assert.equal(html, "<h2 id=\"one\">One</h2>\n<p>Some <strong>bold</strong> text across two lines.</p>\n<h3>Two</h3>\n<ul><li>a</li><li>b</li></ul>\n<ol><li>c</li><li>d</li></ol>");
  });
  test("main headings are listed with the same address they are given", () => {
    assert.deepEqual(headings("## Why does it **shrink**?\ntext\n### Not listed\n## A [link](/size-guide)"),
      [{ id: "why-does-it-shrink", text: "Why does it shrink?" }, { id: "a-link", text: "A link" }]);
    assert.match(renderMarkdown("## Why does it **shrink**?"), /<h2 id="why-does-it-shrink">/);
  });
  test("a quoted box keeps its list", () => {
    assert.equal(renderMarkdown("> **Key Takeaways**\n> - one\n> - two"), "<blockquote><p><strong>Key Takeaways</strong></p>\n<ul><li>one</li><li>two</li></ul></blockquote>");
  });
  test("tables", () => {
    assert.equal(renderMarkdown("| A | B |\n|---|---|\n| 1 | 2 |"),
      '<div class="chart"><table><thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>');
  });
  test("links inside the shop and to other sites", () => {
    assert.equal(renderMarkdown("[Sizes](/size-guide) and [source](https://example.com/a?b=1&c=2)"),
      '<p><a href="/size-guide">Sizes</a> and <a href="https://example.com/a?b=1&amp;c=2" rel="noopener">source</a></p>');
  });
  test("nothing written in an article can become markup or a script link", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) [y](//evil.example) [z](https://a.example/"onclick="1)');
    assert.doesNotMatch(html, /<script|href="javascript|href="\/\/|"onclick=/);
  });
});

describe("every article in content/blog", () => {
  const dir = new URL("../../content/blog/", import.meta.url);
  const posts = readdirSync(dir).filter((f) => f.endsWith(".md"))
    .map((f) => parsePost(f.slice(0, -3), readFileSync(new URL(f, dir), "utf8")));
  const slugs = new Set(posts.map((p) => p.slug));
  // pages that were opened and read before they were cited
  const SOURCES = ["www.cleanipedia.com", "www.persil.com", "www.ariel.in", "tide.in", "www.ariel.co.uk", "tide.com", "www.homesandgardens.com", "consumerhelpline.gov.in"];

  test("there are at least 15, with different titles", () => {
    assert.ok(posts.length >= 15, String(posts.length));
    assert.equal(new Set(posts.map((p) => p.title)).size, posts.length);
    assert.equal(new Set(posts.map((p) => p.description)).size, posts.length);
  });
  for (const p of posts) {
    test(p.slug, () => {
      assert.match(p.slug, /^[a-z0-9-]+$/);
      assert.ok(p.title.length <= 70, `title is ${p.title.length} letters`);
      assert.ok(p.description.length >= 70 && p.description.length <= 160, `description is ${p.description.length} letters`);
      assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(p.body.split(/\s+/).length >= 350, "too short to be useful");
      assert.match(p.body, /> \*\*Key Takeaways\*\*/);
      assert.doesNotMatch(p.body, /[—–]|\[INTERNAL-LINK|\[IMAGE|\[CHART|TODO|lorem/i);
      assert.doesNotMatch(p.body, /^# /m, "the title is the only top heading");
      for (const [, href] of p.body.matchAll(/\]\(([^)]+)\)/g)) {
        if (href.startsWith("https://")) assert.ok(SOURCES.includes(new URL(href).hostname), `unchecked source ${href}`);
        else if (href.startsWith("/blog/")) assert.ok(slugs.has(href.slice(6)), `no such article ${href}`);
        else assert.match(href, /^\/(size-guide|shop|contact|policies\/[a-z-]+|category\/(anarkali|straight|a-line|kurti-sets|festive|daily-wear))$/, href);
      }
    });
  }
});
