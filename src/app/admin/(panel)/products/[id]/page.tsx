import { notFound } from "next/navigation";
import { z } from "zod";
import { pageDb } from "@/lib/admin";
import { imageUrl } from "@/lib/shop";
import { PageHead } from "../../page-head";
import { ActionForm } from "../../../action-form";
import { duplicateProduct, saveProduct } from "../actions";
import { formOptions } from "../form-options";
import { ProductForm, type EditableProduct } from "../product-form";
import { Photos } from "./photos";

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const db = await pageDb();
  const { id } = await params;
  const { saved } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const [{ data: product, error }, options] = await Promise.all([
    db.from("products")
      .select("*, product_images(id, storage_path, position), product_variants(id, size, stock, position)")
      .eq("id", id)
      .order("position", { referencedTable: "product_images" })
      .order("position", { referencedTable: "product_variants" })
      .maybeSingle(),
    formOptions(db),
  ]);
  if (error) throw new Error(`Could not load the product: ${error.message}`);
  if (!product) notFound();

  return (
    <>
      <PageHead title={product.name} back={["/admin/products", "Products"]}
        badges={<span className={`badge ${product.is_active ? "success" : ""}`}>{product.is_active ? "Active" : "Draft"}</span>}
        sub={saved && <span role="status" className="ok">{saved === "new" ? "Saved. Now add photos." : saved === "copy" ? "Copied as a hidden draft with no stock or photos. Change what differs, add photos, then show it." : "Saved."}</span>}
        actions={<ActionForm action={duplicateProduct.bind(null, id)}><button className="ghost">Duplicate</button></ActionForm>} />
      {/* a new key after each save or sale, so the form picks up the stored sizes and stock */}
      <ProductForm key={`${product.updated_at} ${(product as EditableProduct).product_variants.map((v) => v.stock).join()}`} action={saveProduct.bind(null, id)} product={product as EditableProduct} {...options}
        media={
          <Photos
            productId={id}
            name={product.name}
            photos={(product.product_images as { id: string; storage_path: string }[]).map((p) => ({ id: p.id, url: imageUrl(p.storage_path) }))}
          />
        } />
    </>
  );
}
