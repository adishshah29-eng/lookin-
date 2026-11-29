// Shown only on a developer's machine while the shop has no products, so the design can be reviewed.
// Never rendered in a production build. The photos in images/ref have no confirmed permission.
const sample = (id: string, name: string, colour: string, hex: string, price: number) => ({
  id, name, slug: "", category_id: null, colour_name: colour, colour_hex: hex, price, compare_at_price: null,
  description: "", fabric: "", care: "", fit_notes: "", size_chart: null, cod_available: false,
  product_images: [{ storage_path: `/images/ref/${colour.toLowerCase()}.webp`, alt: "", position: 0 }],
  product_variants: [{ id: `${id}-m`, size: "M", stock: 1, position: 0 }],
});

export const SAMPLE_PRODUCTS = [
  sample("s1", "Sample straight kurta", "Mustard", "#e0a100", 129900),
  sample("s2", "Sample anarkali", "Maroon", "#8a1230", 219900),
  sample("s3", "Sample A-line kurta", "Indigo", "#1f4578", 149900),
  sample("s4", "Sample kurti set", "Red", "#b3121d", 249900),
];
