import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Bricolage_Grotesque, Figtree, Hanken_Grotesk, Hind, Karla, Marcellus, Montserrat, Mukta, Playfair_Display, Rozha_One, Young_Serif } from "next/font/google";
import { SHARE_PICTURE } from "@/lib/seo";
import { siteUrl } from "@/lib/shop";
import "./globals.css";

// latin-ext carries the ₹ sign
const body = Montserrat({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const head = Playfair_Display({ variable: "--font-head", subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });

// the other homepage designs' typefaces (home/themes.css): fetched only by a page that uses them
const young = Young_Serif({ variable: "--f-young", weight: "400", subsets: ["latin", "latin-ext"], preload: false });
const hanken = Hanken_Grotesk({ variable: "--f-hanken", subsets: ["latin", "latin-ext"], preload: false });
const bodoni = Bodoni_Moda({ variable: "--f-bodoni", subsets: ["latin", "latin-ext"], preload: false });
const figtree = Figtree({ variable: "--f-figtree", subsets: ["latin", "latin-ext"], preload: false });
const marcellus = Marcellus({ variable: "--f-marcellus", weight: "400", subsets: ["latin", "latin-ext"], preload: false });
const mukta = Mukta({ variable: "--f-mukta", weight: ["400", "600", "700"], subsets: ["latin", "latin-ext"], preload: false });
const rozha = Rozha_One({ variable: "--f-rozha", weight: "400", subsets: ["latin", "latin-ext"], preload: false });
const hind = Hind({ variable: "--f-hind", weight: ["400", "500", "600", "700"], subsets: ["latin", "latin-ext"], preload: false });
const bricolage = Bricolage_Grotesque({ variable: "--f-bricolage", subsets: ["latin", "latin-ext"], preload: false });
const karla = Karla({ variable: "--f-karla", subsets: ["latin", "latin-ext"], preload: false });
const fonts = [body, head, young, hanken, bodoni, figtree, marcellus, mukta, rozha, hind, bricolage, karla].map((f) => f.variable).join(" ");

const description = "Kurtis for every day and every celebration.";


// ownership codes from Google Search Console and Bing Webmaster Tools, when set
const { GOOGLE_SITE_VERIFICATION: google, BING_SITE_VERIFICATION: bing } = process.env;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Look In",
  description,
  openGraph: { title: "Look In", description, siteName: "Look In", type: "website", locale: "en_IN", images: [SHARE_PICTURE] },
  twitter: { card: "summary_large_image" },
  verification: { ...(google && { google }), ...(bing && { other: { "msvalidate.01": bing } }) },
};
export const viewport: Viewport = { themeColor: "#a52d45" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={fonts}>
      <body>{children}</body>
    </html>
  );
}
