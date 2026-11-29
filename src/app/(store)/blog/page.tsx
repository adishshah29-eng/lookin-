import type { Metadata } from "next";
import Link from "next/link";
import { readingMinutes } from "@/lib/blog";
import { getPosts } from "@/lib/posts";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";
import { siteUrl } from "@/lib/shop";
import { Banner, JsonLd } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  const posts = await getPosts();
  return {
    ...pageMeta("Kurti guides · Look In", "Practical guides to choosing, sizing, wearing and washing kurtis.", "/blog"),
    // nothing for search engines until an article is published
    ...(!posts.some((p) => p.published) && { robots: { index: false } }),
  };
}

export default async function Blog() {
  const posts = await getPosts();
  const groups = [...new Set(posts.map((p) => p.category))].sort();
  return (
    <main className="doc blog">
      <JsonLd data={breadcrumbJsonLd([["Home", "/"], ["Kurti guides", "/blog"]], siteUrl)} />
      <Banner title="Kurti guides" line="Choosing, sizing, wearing and washing your kurtis." />
      <div className="wrap">
        <div className="narrow">
          {!posts.length && <p className="note">Our first guides are coming soon.</p>}
          {groups.map((group) => (
            <div key={group} className="post-group">
              <h2>{group}</h2>
              <ul>
                {posts.filter((p) => p.category === group).map((p) => (
                  <li key={p.slug}>
                    <h3><Link href={`/blog/${p.slug}`}>{p.title}</Link></h3>
                    <p>{p.description}</p>
                    <p className="note">{readingMinutes(p.body)} min read{!p.published && " · Draft"}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
