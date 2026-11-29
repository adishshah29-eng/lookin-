import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { saveProduct } from "../actions";
import { formOptions } from "../form-options";
import { ProductForm } from "../product-form";

export default async function NewProduct() {
  const db = await requireAdmin();
  return (
    <div className="grid gap-4">
      <Link href="/admin/products" className="hint flex min-h-11 items-center justify-self-start">← Products</Link>
      <h1>Add product</h1>
      <ProductForm action={saveProduct.bind(null, null)} {...await formOptions(db)} />
    </div>
  );
}
