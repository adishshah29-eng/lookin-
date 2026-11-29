import type { Metadata, Viewport } from "next";
import { Montserrat, Playfair_Display } from "next/font/google";
import { siteUrl } from "@/lib/shop";
import "./globals.css";

// latin-ext carries the ₹ sign
const body = Montserrat({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const head = Playfair_Display({ variable: "--font-head", subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });

const description = "Kurtis for every day and every celebration.";

// set here, not as an opengraph-image file, so a product page's own photo replaces it
const picture = { url: "/images/share.jpg", width: 1200, height: 630, alt: "Look In: kurtis on silk with pink lotus flowers" };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Look In",
  description,
  openGraph: { title: "Look In", description, siteName: "Look In", type: "website", locale: "en_IN", images: [picture] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#a52d45" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
