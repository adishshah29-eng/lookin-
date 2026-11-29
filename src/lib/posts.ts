// Reads the articles in content/blog. Server side only.
import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { parsePost, visiblePosts } from "./blog";

const DIR = path.join(process.cwd(), "content", "blog");

/** Drafts show on a developer's machine, or where BLOG_DRAFTS=yes, never to customers. */
export const showDrafts = () => process.env.NODE_ENV === "development" || process.env.BLOG_DRAFTS === "yes";

async function allPosts() {
  "use cache";
  cacheLife("max"); // the files change only with a new deploy
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".md"));
  return Promise.all(files.map(async (f) => parsePost(f.slice(0, -3), await readFile(path.join(DIR, f), "utf8"))));
}

/** The articles this site shows, newest first. */
export const getPosts = async () => visiblePosts(await allPosts(), showDrafts());

/** The articles search engines are told about: only ones the owner has published. */
export const publishedPosts = async () => visiblePosts(await allPosts(), false);
