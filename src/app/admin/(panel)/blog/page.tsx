import Link from "next/link";
import { pageDb } from "@/lib/admin";
import { filePosts } from "@/lib/posts";
import { ActionForm } from "../../action-form";
import { PageHead } from "../page-head";
import { editBuiltIn, setPublished } from "./actions";

export default async function Blog() {
  const db = await pageDb();
  const [saved, files] = await Promise.all([
    db.from("posts").select("id, slug, title, category, published, published_on").order("published_on", { ascending: false }).order("title"),
    filePosts(),
  ]);
  if (saved.error) throw new Error(`Could not load the articles: ${saved.error.message}`);
  const mine = new Set((saved.data ?? []).map((p) => p.slug));
  // built-in articles that have not been opened for editing yet
  const builtIn = files.filter((p) => !mine.has(p.slug)).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHead title="Blog" actions={<Link href="/admin/blog/new" className="button">Write an article</Link>} />
      <div className="card flush">
        <h2 className="px-4 pt-4 pb-3">Your articles</h2>
        {(saved.data ?? []).length === 0 ? (
          <p className="hint px-4 pb-4">Nothing written here yet. Tap “Write an article”, or open one of the built-in articles below to change it.</p>
        ) : (
          <ul className="index">
            {saved.data!.map((p) => (
              <li key={p.id} className="relative">
                <div className="index-row grid-cols-[minmax(0,1fr)_auto]">
                  <Link href={`/admin/blog/${p.id}`} className="cover truncate">
                    <b className="font-[550]">{p.title}</b>
                    <span className="hint block text-[12px]">{p.category} · {p.published_on}</span>
                  </Link>
                  <ActionForm action={setPublished.bind(null, p.id, !p.published)} className="above">
                    <button role="switch" aria-checked={p.published} aria-label={`Publish ${p.title}`} className="grid min-h-[var(--h)] min-w-11 cursor-pointer place-items-center">
                      <span className="switch" aria-hidden="true" />
                    </button>
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card flush mt-4">
        <h2 className="px-4 pt-4 pb-1">Built-in articles</h2>
        <p className="hint px-4 pb-3">These come with the website. Open one to change it; your copy then replaces the built-in one.</p>
        <ul className="index">
          {builtIn.map((p) => (
            <li key={p.slug} className="index-row grid-cols-[minmax(0,1fr)_auto]">
              <span className="truncate"><b className="font-[550]">{p.title}</b><span className="hint block text-[12px]">{p.category} · {p.date}{p.published ? "" : " · draft"}</span></span>
              <ActionForm action={editBuiltIn.bind(null, p.slug)}><button className="ghost">Edit</button></ActionForm>
            </li>
          ))}
          {builtIn.length === 0 && <li className="hint px-4 pb-4">Every built-in article has been opened for editing.</li>}
        </ul>
      </div>
    </>
  );
}
