import type { Metadata } from "next";
import Link from "next/link";
import type { SizeChart } from "@/lib/product";
import { getShop } from "@/lib/shop";
import { Rule, SizeTable } from "../parts";

export const metadata: Metadata = { title: "Size guide · Look In", description: "Find your kurti size from your body measurements." };

// how to take each measurement; only the ones in the shop's chart are shown
const HOW: Record<string, string> = {
  bust: "Around the fullest part, with the tape level.",
  waist: "Around the narrowest part, without pulling tight.",
  hip: "Around the widest part, feet together.",
};

export default async function SizeGuide() {
  const { settings } = await getShop();
  const chart = settings.size_chart as SizeChart;
  const how = chart.columns.filter((c) => HOW[c.toLowerCase()]);

  return (
    <main className="guide">
      <div className="wrap">
        <div className="head">
          <h1>Size guide</h1>
          <Rule />
          <p>Some kurtis have their own measurements. Check the size guide on the kurti’s page.</p>
        </div>
        <div className="narrow">
          <SizeTable chart={chart} />
          {how.length > 0 && (
            <>
              <h2>How to measure</h2>
              <dl>
                {how.map((c) => (
                  <div key={c}><dt>{c}</dt><dd>{HOW[c.toLowerCase()]}</dd></div>
                ))}
              </dl>
            </>
          )}
          <div className="buttons more"><Link href="/shop" className="btn">See all kurtis</Link></div>
        </div>
      </div>
    </main>
  );
}
