import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LAYOUTS } from "@/lib/layouts";
import { HomePage } from "../../home";

// one homepage design as visitors would see it, without making it live
export const metadata: Metadata = { title: "Homepage preview · Look In", robots: { index: false, follow: false } };

export default async function Preview({ params }: PageProps<"/preview/[layout]">) {
  const { layout } = await params;
  const design = LAYOUTS.find((l) => l.id === layout);
  if (!design) notFound();
  return (
    <>
      <HomePage layout={design.id} />
      <p className="preview-bar">Preview: {design.name}. Your live shop is unchanged.</p>
    </>
  );
}
