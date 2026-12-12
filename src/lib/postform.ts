// Checks on the blog editor's form. No server imports, so the unit tests can run it.
import { z } from "zod";
import { slugify } from "./product.ts";

const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const line = (label: string, max: number) =>
  z.string().trim().min(1, `Enter the ${label}.`).max(max, `The ${label} is too long (${max} letters at most).`)
    .refine((v) => !HIDDEN.test(v) && !/[\r\n]/.test(v), `The ${label} must be on one line.`);

const post = z.object({
  title: line("title", 120),
  description: line("short description", 300),
  category: line("category", 40),
  author: line("author", 60),
  body: z.string().max(60000, "The article is too long.").refine((v) => !HIDDEN.test(v), "Please remove unusual characters from the article."),
});

/** `today` is the date to use when the date box is empty (YYYY-MM-DD). */
export function readPost(form: FormData, today: string) {
  const get = (k: string) => String(form.get(k) ?? "");
  const parsed = post.safeParse({ title: get("title"), description: get("description"), category: get("category"), author: get("author"), body: get("body") });
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0].message };
  const slug = slugify(get("slug").trim() || parsed.data.title);
  if (!slug) return { ok: false as const, error: "Give the article a title or a web address with some letters in it." };
  const typed = get("published_on").trim();
  const day = typed || today;
  // a real calendar day, not just a pattern
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) return { ok: false as const, error: "Enter the date as a real day." };
  return { ok: true as const, data: { ...parsed.data, slug, published_on: day, published: form.has("published") } };
}
