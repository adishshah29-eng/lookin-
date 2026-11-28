import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// latin-ext carries the ₹ sign
const body = Inter({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const head = Plus_Jakarta_Sans({ variable: "--font-head", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Look In",
  description: "Kurtis from Look In.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
