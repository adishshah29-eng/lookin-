import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { blogPostingJsonLd, readingMinutes, renderMarkdown } from "@/lib/blog";
import { getPosts } from "@/lib/posts";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";
import { getShop, siteUrl } from "@/lib/shop";
import { Banner, JsonLd } from "../../parts";

async function find(params: PageProps<"/blog/[slug]">["params"]) {
  const { slug } = await params;
  const posts = await getPosts();
  return { posts, post: posts.find((p) => p.slug === slug) };
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { post } = await find(params);
  if (!post) return { title: "Guide not found · Look In", robots: { index: false } };
  return { ...pageMeta(`${post.title} · Look In`, post.description, `/blog/${post.slug}`), ...(!post.published && { robots: { index: false } }) };
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function Article({ params }: PageProps<"/blog/[slug]">) {
  const [{ posts, post }, { settings }] = await Promise.all([find(params), getShop()]);
  if (!post) notFound();
  // the same subject first, then the rest
  const more = [...posts.filter((p) => p.category === post.category), ...posts.filter((p) => p.category !== post.category)]
    .filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <main className="doc blog">
      <JsonLd data={blogPostingJsonLd(post, siteUrl, settings.shop_name)} />
      <JsonLd data={breadcrumbJsonLd([["Home", "/"], ["Kurti guides", "/blog"], [post.title, `/blog/${post.slug}`]], siteUrl)} />
      <Banner title={post.title} line={`${post.author} · ${day(post.date)} · ${readingMinutes(post.body)} min read`} />
      <div className="wrap">
        <article className="narrow">
          {!post.published && <p className="draft" role="status">Draft: not shown to customers.</p>}
          {/* our own files, turned into HTML by renderMarkdown, which escapes everything */}
          <div dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
        </article>
        {more.length > 0 && (
          <nav className="narrow more-guides" aria-label="More guides">
            <h2>Read next</h2>
            <ul>{more.map((p) => <li key={p.slug}><Link href={`/blog/${p.slug}`}>{p.title}</Link></li>)}</ul>
          </nav>
        )}
        <div className="buttons more">
          <Link href="/blog" className="btn outline">All guides</Link>
          <Link href="/shop" className="btn">See all kurtis</Link>
        </div>
      </div>
    </main>
  );
}
