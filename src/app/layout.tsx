import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";

const display = Barlow_Condensed({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const ui = Barlow({
  variable: "--font-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const body = Inter({
  variable: "--font-body",
  subsets: ["latin"],
});

const description =
  "An open-source, map-first to-do app styled like an open-world game map. Pin tasks to real places, find spots nearby, and set waypoints.";

export const metadata: Metadata = {
  metadataBase: new URL("https://grandtodoapp.vercel.app"),
  title: "GrandTodoApp: your to-dos, on the map",
  openGraph: {
    title: "GrandTodoApp",
    description,
    url: "/",
    siteName: "GrandTodoApp",
    type: "website",
  },
  twitter: { card: "summary", title: "GrandTodoApp", description },
  description,
  applicationName: "GrandTodoApp",
  appleWebApp: { capable: true, title: "GrandTodoApp", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1d2e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${body.variable}`}>
      <body>
        {children}
        {/* Cookie-free visitor and page-view counts (Vercel Web Analytics). */}
        <Analytics />
      </body>
    </html>
  );
}
