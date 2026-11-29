import type { Metadata } from "next";
import Link from "next/link";
import { readingMinutes } from "@/lib/blog";
import { getPosts } from "@/lib/posts";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";
import { siteUrl } from "@/lib/shop";
import { Icon } from "../icons";
import { Banner, JsonLd, Petal, Rule } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  const posts = await getPosts();
  return {
    ...pageMeta("Kurti guides · Look In", "Practical guides to choosing, sizing, wearing and washing kurtis.", "/blog"),
    // nothing for search engines until an article is published
    ...(!posts.some((p) => p.published) && { robots: { index: false } }),
  };
}

// the order a shopper meets these questions; a new topic goes after them
const ORDER = ["Choosing and buying", "Size and fit", "Styling", "Fabric care"];
const place = (topic: string) => (ORDER.indexOf(topic) + 1 || ORDER.length + 1);
const idFor = (topic: string) => topic.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Three cards to a row; the first two or four are made half a row wide where that leaves no gap. */
const wide = (index: number, count: number) =>
  (count % 3 === 2 && index < 2) || (count % 3 === 1 && count > 1 && index < 4);

export default async function Blog() {
  const posts = await getPosts();
  const topics = [...new Set(posts.map((p) => p.category))].sort((a, b) => place(a) - place(b) || a.localeCompare(b));
  return (
    <main className="doc blog">
      <JsonLd data={breadcrumbJsonLd([["Home", "/"], ["Kurti guides", "/blog"]], siteUrl)} />
      <Banner title="Kurti guides" line="Choosing, sizing, wearing and washing your kurtis." />
      <div className="wrap blog-list">
        {!posts.length && <p className="note">Our first guides are coming soon.</p>}
        {topics.length > 1 && (
          <nav className="filter-cats" aria-label="Topics">
            {topics.map((topic) => <a key={topic} href={`#${idFor(topic)}`} className="chip">{topic}</a>)}
          </nav>
        )}
        {topics.map((topic) => {
          const list = posts.filter((p) => p.category === topic);
          return (
            <div key={topic} id={idFor(topic)} className="post-group">
              <div className="head">
                <h2>{topic}</h2>
                <Rule />
              </div>
              <ul data-odd={list.length % 2 === 1 || undefined}>
                {list.map((p, i) => (
                  <li key={p.slug} data-wide={wide(i, list.length) || undefined} data-alone={list.length === 1 || undefined}>
                    {wide(i, list.length) && <Petal n={((i % 3) + 1)} />}
                    <h3><Link href={`/blog/${p.slug}`}>{p.title}</Link></h3>
                    <p>{p.description}</p>
                    <p className="meta">{readingMinutes(p.body)} min read{!p.published && " · Draft"}<Icon name="arrow" /></p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </main>
  );
}
