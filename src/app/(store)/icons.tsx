// Line icons in one stroke style (.icon in store.css), drawn on a 24 grid.
const PATHS = {
  bag: "M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1",
  arrow: "M4 12h15M13 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  lotus: "M12 4c2.500 2.500 3.500 5 3.500 7.500S14 16 12 17.500C10 16 8.500 14 8.500 11.500S9.500 6.500 12 4M8.800 13.500C7 11 5 9.800 3 9.500c0 5 3.500 8.500 9 8.500s9-3.500 9-8.500c-2 .3-4 1.5-5.800 4M5 20.500h14",
  truck: "M2.500 6h11v10h-11zM13.500 9.500H18l3.500 3.500v3h-8M6 19a1.800 1.800 0 1 0 0-3.600A1.800 1.800 0 0 0 6 19M17.500 19a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600",
  exchange: "M8 4 4 8l4 4M4 8h11a5 5 0 0 1 0 10H9",
  shield: "M12 3 19.500 6v5.500c0 4.500-3 7.800-7.500 9.500-4.500-1.700-7.500-5-7.500-9.500V6zM8.800 12l2.200 2.200 4.300-4.400",
  chat: "M4 20l1.300-4A8 8 0 1 1 8 18.700zM9 11.500h.01M12.5 11.500h.01M16 11.500h.01",
};

export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

// finer drawings for the category cards, on a 48 grid
const GARMENTS: Record<string, string> = {
  // fitted bodice, wide pleated skirt
  anarkali: "M19 5c1.5 3 8.500 3 10 0l5 3 3.500 11-3.800 1.300L31 13l-1.300 8.500L39 41c-9 3.200-21 3.200-30 0l9.300-19.500L17 13l-2.700 7.300L10.500 19 14 8l5-3M18.300 21.500c3.800 1.300 7.600 1.300 11.400 0M22 22.500 17.500 42.500M26 22.500 30.500 42.500M24 23v20",
  // long straight cut with a placket and side slits
  straight: "M19 4.500c1.500 3 8.500 3 10 0l6 3 4.500 16-4.200 1.200L32.500 16v28h-17V16l-2.800 8.700-4.200-1.200L13 7.500l6-3M24 7v13M19.500 44v-9M28.500 44v-9M22.500 11.500h.010M22.500 15.500h.010",
  // narrow shoulders opening to the hem, V neck
  "a-line": "M19 5c1.5 3 8.500 3 10 0l5.500 3 3.500 12-4 1.2-2.500-7.700-.5 6.500 6 23c-8.500 2.600-17.500 2.600-26 0l6-23-.5-6.500-2.500 7.700-4-1.200 3.5-12 5.500-3M20.5 6.800 24 13l3.500-6.200M24 17h.01M24 22h.01M24 27h.01",
  // kurta over trousers
  "kurti-sets": "M19.500 4c1.500 2.500 7.500 2.500 9 0l5 2.500 3 11-3.500 1-2-6.500 1.500 17c-5.500 1.800-11.500 1.800-17 0l1.500-17-2 6.500-3.500-1 3-11 5-2.500M20 30.500 17.500 45h5l1.500-13 1.5 13h5L28 30.500M24 7v9",
  // a lotus bloom
  festive: "M24 9c4 4.500 6 9 6 13.500S27 31 24 33c-3-2-6-6-6-10.500S20 13.500 24 9M18.500 24C15 19.500 11 17.500 7 17.500c0 9 6.500 16 17 15.500M29.500 24c3.500-4.500 7.500-6.500 11.500-6.500 0 9-6.500 16-17 15.500M10 30c-2.500-.3-4.500.2-6 1 3.500 6 10.500 8.500 20 5.5 9.500 3 16.500.5 20-5.500-1.500-.8-3.500-1.300-6-1M14 42h20",
};
const HANGER = "M20 16a4 4 0 1 1 4 4v3.500L42 35c1.600 1 .9 3.500-1 3.500H7c-1.900 0-2.600-2.500-1-3.500l18-11.500";

/** Categories the owner adds later get the hanger. */
export const CategoryIcon = ({ slug }: { slug: string }) => (
  <svg viewBox="0 0 48 48" className="cat-icon" aria-hidden="true">
    <path d={GARMENTS[slug] ?? HANGER} />
  </svg>
);

/** The service lines are the owner's own text, so the icon follows the words. */
export const serviceIcon = (line: string): IconName =>
  /track|ship|deliver|dispatch/i.test(line) ? "truck"
  : /exchange|return/i.test(line) ? "exchange"
  : /whatsapp|chat|support/i.test(line) ? "chat"
  : /pay|cod|cash|secure/i.test(line) ? "shield"
  : "lotus";
