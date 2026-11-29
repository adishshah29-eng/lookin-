// The blog's articles are Markdown files in content/blog. This reads them and turns them into safe HTML.
// Only the Markdown the articles use is understood. No server imports, so the unit tests can run it.

export type Post = {
  slug: string; title: string; description: string; date: string; author: string; category: string;
  /** false until the owner has read it: drafts are not shown on the live site */
  published: boolean; body: string;
};

const REQUIRED = ["title", "description", "date", "author", "category"] as const;

export function parsePost(slug: string, raw: string): Post {
  const match = raw.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`Article ${slug}: the details between --- lines are missing`);
  const details = Object.fromEntries(
    match[1].split("\n").flatMap((line) => {
      const pair = line.match(/^(\w+):\s*(.*)$/);
      return pair ? [[pair[1], pair[2].replace(/^"(.*)"$/, "$1").trim()]] : [];
    }),
  );
  for (const key of REQUIRED) if (!details[key]) throw new Error(`Article ${slug}: ${key} is missing`);
  const { title, description, date, author, category, published } = details;
  return { slug, title, description, date, author, category, published: published === "true", body: match[2] };
}

export const visiblePosts = (posts: Post[], drafts: boolean) =>
  posts.filter((p) => drafts || p.published).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

export const readingMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 220));

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Bold and links, on text that has already been made safe. Only the shop's own pages and https links. */
const inline = (text: string) =>
  escape(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^()\s]+)\)/g, (all, label, href) =>
      /^\/(?!\/)/.test(href) ? `<a href="${href}">${label}</a>`
        : href.startsWith("https://") ? `<a href="${href}" rel="noopener">${label}</a>`
          : label);

const anchor = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** An article's main headings, for its list of contents. */
export const headings = (markdown: string) =>
  [...markdown.matchAll(/^## (.+?)\s*$/gm)].map(([, text]) => {
    const words = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*/g, "");
    return { id: anchor(words), text: words };
  });

const cells = (row: string) => row.replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));

export function renderMarkdown(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;
  /** takes the following lines that match, without their marker */
  const take = (marker: RegExp) => {
    const taken: string[] = [];
    while (i < lines.length && marker.test(lines[i])) taken.push(lines[i++].replace(marker, ""));
    return taken;
  };
  const items = (list: string[]) => list.map((t) => `<li>${inline(t)}</li>`).join("");
  while (i < lines.length) {
    const line = lines[i];
    const heading = line.match(/^(##|###) (.*)$/);
    if (!line.trim()) i++;
    else if (heading) {
      const level = heading[1].length;
      const id = level === 2 ? ` id="${headings(line)[0].id}"` : "";
      html.push(`<h${level}${id}>${inline(heading[2])}</h${level}>`);
      i++;
    } else if (line.startsWith(">")) html.push(`<blockquote>${renderMarkdown(take(/^> ?/).join("\n"))}</blockquote>`);
    else if (line.startsWith("- ")) html.push(`<ul>${items(take(/^- /))}</ul>`);
    else if (/^\d+\. /.test(line)) html.push(`<ol>${items(take(/^\d+\. /))}</ol>`);
    else if (line.startsWith("|")) {
      const [head, , ...rows] = take(/^(?=\|)/);
      html.push(`<div class="chart"><table><thead><tr>${cells(head).map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${
        rows.map((row) => `<tr>${cells(row).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else {
      const text = [lines[i++]];
      while (i < lines.length && lines[i].trim() && !/^(#{2,3} |>|- |\d+\. |\|)/.test(lines[i])) text.push(lines[i++]);
      html.push(`<p>${inline(text.join(" "))}</p>`);
    }
  }
  return html.join("\n");
}

export function blogPostingJsonLd(post: Post, site: string, shop: string) {
  const url = new URL(`/blog/${post.slug}`, site).href;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    url,
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.date,
    inLanguage: "en-IN",
    image: new URL("/images/share.jpg", site).href,
    author: { "@type": "Organization", name: post.author, url: new URL("/about", site).href },
    publisher: { "@type": "Organization", name: shop, url: new URL("/", site).href },
    mainEntityOfPage: url,
  };
}
