import Image from "next/image";
import { requireAdmin } from "@/lib/admin";
import { layoutId, LAYOUTS } from "@/lib/layouts";
import { ActionForm } from "../../action-form";
import { PageHead } from "../page-head";
import { setLayout } from "./actions";

export default async function Design() {
  const db = await requireAdmin();
  const { data, error } = await db.from("settings").select("*").single();
  if (error) throw new Error(`Could not load the designs: ${error.message}`);
  // false until the database has the column (supabase/migrations)
  const ready = typeof data.home_layout === "string";
  const live = layoutId(data.home_layout);

  return (
    <>
      <PageHead title="Homepage design" sub="How your shop’s first page looks. Preview opens a design in a new tab and changes nothing." />
      {!ready && <p role="status" className="banner mb-4">The database needs its latest update before you can choose a design. Previews already work.</p>}
      <ul className="designs">
        {LAYOUTS.map((l) => (
          <li key={l.id}>
            <article className="card design" aria-label={l.name}>
              {/* shortcut: pictures taken once; take them again after changing a design */}
              <span className="look">
                <Image src={`/images/layouts/thumb-${l.id}.webp`} alt={`The ${l.name} design`} fill sizes="(max-width: 640px) 100vw, 360px" />
              </span>
              <h2>{l.name} {live === l.id && <span className="badge success">Live</span>}</h2>
              <p className="hint">{l.about}</p>
              <p className="swatches" aria-hidden="true">{l.swatches.map((c) => <i key={c} style={{ background: c }} />)}</p>
              <div className="design-actions">
                <a href={`/preview/${l.id}`} target="_blank" rel="noopener" className="ghost">Preview</a>
                {live !== l.id && (
                  <ActionForm action={setLayout.bind(null, l.id)} confirm={`Make “${l.name}” your live homepage?`}>
                    <button className="button" disabled={!ready}>Use this layout</button>
                  </ActionForm>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </>
  );
}
