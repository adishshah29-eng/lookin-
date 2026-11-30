// The homepage designs the owner can choose between. No server imports, so the unit tests can run it.

/** `swatches`: the ground, the main colour and the second colour, as shown on the admin's Design page. */
export const LAYOUTS = [
  { id: "classic", name: "Classic", swatches: ["#fff2e5", "#a52d45", "#c99a4d"],
    about: "The original: silk, lotus and petals, with a wall of kurti photos under the headline." },
  { id: "blockprint", name: "Block print", swatches: ["#f3efe4", "#1d2f63", "#a3341f"],
    about: "Indigo and madder, like a hand-printing workshop. A split opening and printed borders." },
  { id: "studio", name: "Studio", swatches: ["#ffffff", "#101010", "#1f3fd1"],
    about: "A fashion magazine: white, black and cobalt, a very large headline and big photos." },
  { id: "haveli", name: "Haveli", swatches: ["#f6e3cf", "#9d3f22", "#0f5a57"],
    about: "Sandstone, terracotta and teal, with every photo in an arched window." },
  { id: "midnight", name: "Midnight", swatches: ["#0a241d", "#f2ab1d", "#f6eeda"],
    about: "For festival season: deep green and marigold, with kurtis in a row you can slide." },
  { id: "bazaar", name: "Bazaar", swatches: ["#f6b717", "#c8261a", "#00646d"],
    about: "Bright blocks of colour, categories at the top and kurtis straight away." },
] as const;

export type LayoutId = (typeof LAYOUTS)[number]["id"];

export const isLayout = (value: unknown): value is LayoutId => LAYOUTS.some((l) => l.id === value);

/** The saved choice, or the original for anything unknown, such as a database without the choice yet. */
export const layoutId = (value: unknown): LayoutId => (isLayout(value) ? value : "classic");
