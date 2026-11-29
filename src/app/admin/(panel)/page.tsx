import { redirect } from "next/navigation";

// the dashboard comes with orders (M5)
export default function Admin() {
  redirect("/admin/products");
}
