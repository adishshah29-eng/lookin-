// The articles: the files in content/blog, and the ones written in the admin. Server side only.
import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { parsePost, visiblePosts, type Post } from "./blog";

const DIR = path.join(process.cwd(), "content", "blog");

/** Drafts show on a developer's machine, or where BLOG_DRAFTS=yes, never to customers. */
export const showDrafts = () => process.env.NODE_ENV === "development" || process.env.BLOG_DRAFTS === "yes";

/** The articles in content/blog. */
export async function filePosts() {
  "use cache";
  cacheLife("max"); // the files change only with a new deploy
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".md"));
  return Promise.all(files.map(async (f) => parsePost(f.slice(0, -3), await readFile(path.join(DIR, f), "utf8"))));
}

/** The published articles written in the admin, and every address they use (a draft still replaces a file's article). */
async function savedPosts() {
  "use cache";
  cacheTag("posts");
  cacheLife("minutes");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const [rows, slugs] = await Promise.all([
    db.from("posts").select("slug, title, description, category, author, published_on, published, body"),
    db.from("post_slugs").select("slug"),
  ]);
  const error = rows.error ?? slugs.error;
  if (error) throw new Error(`Could not load the articles: ${error.message}`);
  const posts: Post[] = (rows.data ?? []).map(({ published_on, ...p }) => ({ ...p, date: published_on }));
  return { posts, taken: (slugs.data ?? []).map((s) => s.slug) };
}

async function allPosts() {
  // if the database can't be read, the articles in files still show: a broken blog must not break every page
  const [files, saved] = await Promise.all([filePosts(), savedPosts().catch((e) => { console.error(e); return { posts: [] as Post[], taken: [] as string[] }; })]);
  const taken = new Set(saved.taken);
  return [...files.filter((p) => !taken.has(p.slug)), ...saved.posts];
}

/** The articles this site shows, newest first. */
export const getPosts = async () => visiblePosts(await allPosts(), showDrafts());

/** The articles search engines are told about: only ones the owner has published. */
export const publishedPosts = async () => visiblePosts(await allPosts(), false);
