import { requireAdmin } from "@/lib/admin";
import { PageHead } from "../../page-head";
import { saveProduct } from "../actions";
import { formOptions } from "../form-options";
import { NewProductForm } from "../product-form";

export default async function NewProduct() {
  const db = await requireAdmin();
  return (
    <>
      <PageHead title="Add product" back={["/admin/products", "Products"]} />
      <NewProductForm action={saveProduct.bind(null, null)} {...await formOptions(db)} />
    </>
  );
}
