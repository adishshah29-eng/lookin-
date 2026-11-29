// Checks what the admin's product form sends. No server imports, so the unit tests can run it.
import { z } from "zod";

export const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
export const MAX_PHOTOS = 8;

/** True when the file starts like a JPEG. Its name and type are only what the sender says. */
export async function isJpeg(file: Blob) {
  const [a, b, c] = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return a === 0xff && b === 0xd8 && c === 0xff;
}

export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");

export type SizeChart = { unit: "in" | "cm"; columns: string[]; rows: { size: string; values: (number | null)[] }[] };

const text = (label: string, max: number) => z.string().trim().max(max, `${label} is too long (${max} letters at most).`);

/** "1299" or "1299.50" rupees, to paise. */
const rupees = (label: string) =>
  z.string().trim()
    .regex(/^\d{1,7}(\.\d{1,2})?$/, `${label} must be a number in rupees, like 1299.`)
    .transform((v) => Math.round(Number(v) * 100))
    .refine((v) => v > 0, `${label} must be more than 0.`);

const json = <T extends z.ZodType>(schema: T, message: string) =>
  z.string().transform((value, ctx) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
  }).pipe(schema);

const sizeName = z.string().trim().min(1, "Every size needs a name.").max(20, "A size name is too long.");

const variants = z
  .array(z.object({
    id: z.uuid().optional(),
    size: sizeName,
    stock: z.number("Stock must be a whole number.").int("Stock must be a whole number.")
      .min(0, "Stock can't be below 0.").max(9999, "Stock is too high."),
    was: z.number().int().optional(), // stock when the form opened
  }))
  .min(1, "Add at least one size.")
  .max(30, "Too many sizes.")
  .refine((list) => new Set(list.map((v) => v.size.toLowerCase())).size === list.length, "Two sizes have the same name.");

export const sizeChart = z
  .object({
    unit: z.enum(["in", "cm"]),
    columns: z.array(z.string().trim().min(1, "Every measurement needs a name.").max(20, "A measurement name is too long."))
      .min(1, "The size chart needs at least one measurement.").max(8, "Too many measurements."),
    rows: z.array(z.object({
      size: sizeName,
      values: z.array(z.number("Measurements must be numbers.").positive("Measurements must be more than 0.").max(500, "A measurement is too high.").nullable()),
    })).max(30),
  })
  .refine((c) => c.rows.every((r) => r.values.length === c.columns.length), "The size chart is incomplete.");

const product = z
  .object({
    name: text("Name", 120).min(1, "Enter a name."),
    slug: text("Web address", 80),
    description: text("Description", 4000),
    fabric: text("Fabric", 200),
    care: text("Care instructions", 1000),
    fit_notes: text("Fit notes", 1000),
    category_id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
    colour_name: text("Colour name", 60),
    colour_hex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    price: rupees("Price"),
    compare_at_price: z.union([z.literal("").transform(() => null), rupees("Original price")]),
    cod_available: z.string().optional().transform(Boolean),
    is_active: z.string().optional().transform(Boolean),
    variants: json(variants, "The sizes could not be read."),
    // empty means: use the shop's default chart
    size_chart: z.union([z.literal("").transform(() => null), json(sizeChart, "The size chart could not be read.")]),
  })
  .refine((p) => p.compare_at_price === null || p.compare_at_price > p.price, "The original price must be higher than the price.");

export function parseProduct(form: FormData) {
  const raw = Object.fromEntries(form);
  // the colour picker always has a value; the tick box says whether it counts
  if (!raw.swatch) delete raw.colour_hex;
  const result = product.safeParse(raw);
  return result.success ? { data: result.data } : { error: result.error.issues[0].message };
}
