import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { imageUrl } from "@/lib/shop";
import { saveProduct } from "../actions";
import { formOptions } from "../form-options";
import { ProductForm, type EditableProduct } from "../product-form";
import { Photos } from "./photos";

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const db = await requireAdmin();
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
    <div className="grid gap-4">
      <Link href="/admin/products" className="hint flex min-h-11 items-center justify-self-start">← Products</Link>
      <h1>{product.name}</h1>
      {saved && <p role="status" className="ok">{saved === "new" ? "Saved. Now add photos." : "Saved."}</p>}
      <Photos
        productId={id}
        name={product.name}
        photos={(product.product_images as { id: string; storage_path: string }[]).map((p) => ({ id: p.id, url: imageUrl(p.storage_path) }))}
      />
      {/* a new key after each save, so the form picks up the stored sizes */}
      <ProductForm key={product.updated_at} action={saveProduct.bind(null, id)} product={product as EditableProduct} {...options} />
    </div>
  );
}
