import type { Metadata, Viewport } from "next";
import { Montserrat, Playfair_Display } from "next/font/google";
import { SHARE_PICTURE } from "@/lib/seo";
import { siteUrl } from "@/lib/shop";
import "./globals.css";

// latin-ext carries the ₹ sign
const body = Montserrat({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const head = Playfair_Display({ variable: "--font-head", subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });

const fonts = [body, head].map((f) => f.variable).join(" ");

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
