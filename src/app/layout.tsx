import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import localFont from "next/font/local";
import "./globals.css";
// Loaded early, with a stand-in of the same width, so the page does not jump.
const face = localFont({ src: "../../node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2", weight: "100 900", variable: "--face", adjustFontFallback: "Arial" });
export const metadata: Metadata = {
  title: { default: `${product.name}: find the water that never stops`, template: `%s | ${product.name}` },
  description: "For small water departments. Curbkey reads the file your meter program already makes, shows the homes where water has not stopped for days, and writes the letter.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
};
export const viewport: Viewport = { themeColor: "#bcd293" };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en" className={face.variable}><body>{children}</body></html>; }
