"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { readPost } from "@/lib/postform";
import { filePosts } from "@/lib/posts";
import type { ActionState } from "../../action-form";

const uuid = (value: unknown) => z.uuid().parse(value);
const taken = { error: "Another article already uses that web address. Change it and save again." };
const today = () => new Date(new Date().getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10); // India's date

export async function savePost(id: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const read = readPost(form, today());
  if (!read.ok) return { error: read.error };
  if (id === null) {
    const made = await db.from("posts").insert(read.data).select("id").single();
    if (made.error) return made.error.code === "23505" ? taken : { error: `Could not save: ${made.error.message}` };
    updateTag("posts");
    redirect(`/admin/blog/${made.data.id}?saved=1`);
  }
  const saved = await db.from("posts").update({ ...read.data, updated_at: new Date().toISOString() }).eq("id", uuid(id)).select("id");
  if (saved.error) return saved.error.code === "23505" ? taken : { error: `Could not save: ${saved.error.message}` };
  if (!saved.data.length) return { error: "This article no longer exists." };
  updateTag("posts");
  redirect(`/admin/blog/${id}?saved=1`);
}

export async function setPublished(id: string, on: boolean): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("posts").update({ published: on === true }).eq("id", uuid(id));
  if (result.error) return { error: `Could not change it: ${result.error.message}` };
  updateTag("posts");
  return { error: "" };
}

export async function deletePost(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("posts").delete().eq("id", uuid(id));
  if (result.error) return { error: `Could not delete it: ${result.error.message}` };
  updateTag("posts");
  redirect("/admin/blog");
}

/** Copies one of the built-in articles into the editor, so it can be changed. The copy replaces the file's version. */
export async function editBuiltIn(slug: string): Promise<ActionState> {
  const db = await requireAdmin();
  const file = (await filePosts()).find((p) => p.slug === slug);
  if (!file) return { error: "That article no longer exists." };
  const made = await db.from("posts").insert({
    slug: file.slug, title: file.title, description: file.description, category: file.category, author: file.author,
    published_on: file.date, published: file.published, body: file.body,
  }).select("id").single();
  if (made.error) return { error: `Could not open it for editing: ${made.error.message}` };
  updateTag("posts");
  redirect(`/admin/blog/${made.data.id}`);
}
