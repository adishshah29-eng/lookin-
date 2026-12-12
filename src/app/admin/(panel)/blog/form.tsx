import { ActionForm, type ActionState } from "../../action-form";

export type EditablePost = {
  slug: string; title: string; description: string; category: string; author: string; published_on: string; published: boolean; body: string;
};

/** The article form. Plain Markdown in the big box: ## for a heading, - for a list, **bold**, [words](/shop) for a link. */
export function PostForm({ action, post }: { action: (state: ActionState, form: FormData) => Promise<ActionState>; post?: EditablePost }) {
  return (
    <ActionForm action={action} className="layout">
      <div className="grid min-w-0 content-start gap-4">
        <section className="card grid gap-3">
          <label className="field">Title<input name="title" defaultValue={post?.title} required maxLength={120} /></label>
          <label className="field">Short description (shown in search results)<input name="description" defaultValue={post?.description} required maxLength={300} /></label>
          <label className="field">Article
            <textarea name="body" defaultValue={post?.body} rows={22} maxLength={60000} className="font-mono text-[13px]" />
          </label>
          <p className="hint">Write in plain text. Start a heading with <code>## </code>, a list item with <code>- </code>, put <code>**two stars**</code> round bold words, and link with <code>[words](/shop)</code>.</p>
        </section>
      </div>
      <div className="grid min-w-0 content-start gap-4">
        <section className="card grid gap-3">
          <label className="check"><input type="checkbox" name="published" defaultChecked={post?.published} />Show on the website</label>
          <label className="field">Date<input name="published_on" type="date" defaultValue={post?.published_on} /></label>
          <label className="field">Category<input name="category" defaultValue={post?.category ?? "Kurti guide"} required maxLength={40} /></label>
          <label className="field">Author<input name="author" defaultValue={post?.author ?? "Look In"} required maxLength={60} /></label>
          <label className="field">Web address (made from the title if empty)<input name="slug" defaultValue={post?.slug} maxLength={80} placeholder="my-article" /></label>
          <button className="button justify-self-end">Save</button>
        </section>
      </div>
    </ActionForm>
  );
}
