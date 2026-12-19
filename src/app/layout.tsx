import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0f172a",
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "Risba Studio — Profesionalne tehnične risbe 2D in 3D | Made by Markec",
  description:
    "Slovenska aplikacija za tehnične risbe 2D (tloris, naris, stranski ris, prerez A–A) in 3D predogled v milimetrih. Kosovnica z rezalnim seznamom ter izvoz v PDF v merilu, SVG, DXF in PNG. Made by Markec.",
  applicationName: "Risba Studio",
  authors: [{ name: "Markec" }],
  keywords: [
    "tehnične risbe",
    "2D risba",
    "3D predogled",
    "kosovnica",
    "rezalni seznam",
    "ograja",
    "terasa",
    "stopnice",
    "Risba Studio",
    "Made by Markec",
  ],
  openGraph: {
    type: "website",
    locale: "sl_SI",
    siteName: "Risba Studio",
    title: "Risba Studio — Tehnične risbe 2D in 3D v mm | Made by Markec",
    description:
      "Takojšnja 2D tehnična risba s kotiranjem (A3/A4), interaktivni 3D model, 7 predlog izdelkov, kosovnica s koti reza ter izvoz v PDF, SVG, DXF in PNG.",
    url: "/",
    images: [
      {
        url: "/og-risba-studio.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Risba Studio — Profesionalne tehnične risbe 2D in 3D (Made by Markec)",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Risba Studio — Tehnične risbe 2D in 3D | Made by Markec",
    description:
      "Vnos mer v mm, tloris, naris, stranski ris, prerez, 3D predogled, kosovnica in izvoz v PDF v merilu, SVG, DXF, PNG.",
    images: ["/og-risba-studio.png"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sl">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
