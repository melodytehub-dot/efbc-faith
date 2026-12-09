import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { SiteFooter, SiteHeader, TabBar } from "@/components/SiteChrome";
import { Announcement } from "@/components/Announcement";
import { PdfViewer } from "@/components/PdfViewer";
import { church } from "@/lib/church";
import Template from "./template";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.efbcusa.com"),
  title: {
    default: `${church.name} | Star City, Arkansas`,
    template: `%s | ${church.name}`,
  },
  description:
    "A Burmese Chin congregation in Star City, Arkansas. Worship in English and Chin.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: church.name,
    description: "Worship in English and Chin, with the Bible, hymns, sermons, and events.",
    images: ["/images/hero-sunrise.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#040609",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={figtree.variable}>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">
          <Announcement />
          <Template>{children}</Template>
        </main>
        <SiteFooter />
        <TabBar />
        <PdfViewer />
      </body>
    </html>
  );
}
