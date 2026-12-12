import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { pageDb } from "@/lib/admin";
import { ActionForm } from "../../../action-form";
import { PageHead } from "../../page-head";
import { deletePost, savePost } from "../actions";
import { PostForm, type EditablePost } from "../form";

export default async function EditPost({ params, searchParams }: PageProps<"/admin/blog/[id]">) {
  const { id } = await params;
  const { saved } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await pageDb();
  const { data: post, error } = await db.from("posts").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load the article: ${error.message}`);
  if (!post) notFound();

  return (
    <>
      <PageHead title={post.title} back={["/admin/blog", "Blog"]}
        badges={<span className={`badge ${post.published ? "success" : ""}`}>{post.published ? "Shown" : "Draft"}</span>}
        sub={saved ? <span role="status" className="ok">Saved.</span> : undefined}
        actions={post.published ? <Link href={`/blog/${post.slug}`} target="_blank" className="ghost">View on the website</Link> : undefined} />
      <PostForm key={post.updated_at} action={savePost.bind(null, id)} post={post as EditablePost} />
      <ActionForm action={deletePost.bind(null, id)} confirm={`Delete “${post.title}”? This can’t be undone.`} className="mt-4">
        <button className="ghost">Delete this article</button>
      </ActionForm>
    </>
  );
}
