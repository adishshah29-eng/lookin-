// Shown only on a developer's machine while the shop has no products, so the design can be reviewed.
// Never rendered in a production build. The photos are AI-generated.
const sample = (id: string, name: string, colour: string, hex: string, price: number) => ({
  id, name, category_id: null, colour_name: colour, colour_hex: hex, price, compare_at_price: null,
  product_images: [{ storage_path: `/images/newin-${colour.toLowerCase()}.webp`, alt: "", position: 0 }],
  product_variants: [{ stock: 1 }],
});

export const SAMPLE_PRODUCTS = [
  sample("s1", "Sample straight kurta", "Mustard", "#e0a100", 129900),
  sample("s2", "Sample anarkali", "Maroon", "#8a1230", 219900),
  sample("s3", "Sample A-line kurta", "Indigo", "#1f4578", 149900),
  sample("s4", "Sample kurti set", "Emerald", "#0b5c3f", 249900),
];
