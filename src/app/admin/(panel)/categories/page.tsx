import { requireAdmin } from "@/lib/admin";
import { ActionForm } from "../../action-form";
import { PageHead } from "../page-head";
import { addCategory, deleteCategory, moveCategory, saveCategory } from "./actions";

export default async function Categories() {
  const db = await requireAdmin();
  const { data: categories, error } = await db
    .from("categories")
    .select("id, name, show_on_home, products(count)")
    .order("position")
    .order("name");
  if (error) throw new Error(`Could not load categories: ${error.message}`);

  return (
    <div className="grid gap-4">
      <PageHead title="Categories" sub="The shop lists them in this order. Up to 3 can show on the home page." />

      <ul className="grid gap-2">
        {categories.map((c, i) => {
          const count = (c.products as unknown as { count: number }[])[0]?.count ?? 0;
          return (
            <li key={c.id} className="card grid gap-2">
              {/* the key re-reads the stored values after a save */}
              <ActionForm key={`${c.name}:${c.show_on_home}`} action={saveCategory.bind(null, c.id)} className="grid gap-2">
                <div className="flex items-end gap-2">
                  <label className="field flex-1">
                    <span>Name <span className="hint">· {count} {count === 1 ? "product" : "products"}</span></span>
                    <input name="name" defaultValue={c.name} required maxLength={40} />
                  </label>
                  <button className="ghost">Save</button>
                </div>
                <label className="check"><input type="checkbox" name="show_on_home" defaultChecked={c.show_on_home} />Show on the home page</label>
              </ActionForm>
              <div className="flex flex-wrap items-start gap-2">
                <ActionForm action={moveCategory.bind(null, c.id, -1)}>
                  <button className="ghost" disabled={i === 0} aria-label={`Move ${c.name} up`}>↑</button>
                </ActionForm>
                <ActionForm action={moveCategory.bind(null, c.id, 1)}>
                  <button className="ghost" disabled={i === categories.length - 1} aria-label={`Move ${c.name} down`}>↓</button>
                </ActionForm>
                <ActionForm action={deleteCategory.bind(null, c.id)} className="ml-auto"
                  confirm={`Delete the category “${c.name}”? Its products are kept, without a category.`}>
                  <button className="hint min-h-11 cursor-pointer px-2 underline">Delete<span className="sr-only"> {c.name}</span></button>
                </ActionForm>
              </div>
            </li>
          );
        })}
      </ul>
      {/* the key empties the box once the category appears */}
      <ActionForm key={categories.length} action={addCategory} className="card grid gap-2">
        <label className="field">New category<input name="name" required maxLength={40} /></label>
        <button className="button justify-self-start">Add category</button>
      </ActionForm>
    </div>
  );
}
