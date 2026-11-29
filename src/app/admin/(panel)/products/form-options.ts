import type { requireAdmin } from "@/lib/admin";
import type { SizeChart } from "@/lib/product";

/** What the product form needs besides the product itself. */
export async function formOptions(db: Awaited<ReturnType<typeof requireAdmin>>) {
  const [categories, settings] = await Promise.all([
    db.from("categories").select("id, name").order("position"),
    db.from("settings").select("size_chart").single(),
  ]);
  const error = categories.error ?? settings.error;
  if (error) throw new Error(`Could not load the form: ${error.message}`);
  return { categories: categories.data!, defaultChart: settings.data!.size_chart as SizeChart };
}
