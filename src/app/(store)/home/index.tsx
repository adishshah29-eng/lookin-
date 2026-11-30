// The homepage in whichever design is asked for.
import type { LayoutId } from "@/lib/layouts";
import { homeData } from "./data";
import { Classic } from "./classic";
import { Bazaar, BlockPrint, Haveli, Midnight, Studio } from "./designs";
import "./themes.css";

const DESIGNS = { blockprint: BlockPrint, studio: Studio, haveli: Haveli, midnight: Midnight, bazaar: Bazaar };

export async function HomePage({ layout }: { layout: LayoutId }) {
  const d = await homeData();
  if (layout === "classic") return <Classic d={d} />;
  const Design = DESIGNS[layout];
  return <Design d={d} art={`/images/layouts/${layout}.webp`} />;
}
