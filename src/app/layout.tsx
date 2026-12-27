import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Public_Sans, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navigation/Navbar";
import Footer from "@/components/navigation/Footer";
import { CrewProvider } from "@/components/crew/CrewProvider";
import CockpitCompanionDock from "@/components/shared/CockpitCompanionDock";
import {
  OfflineCockpitProvider,
  OfflineCockpitStatusBar,
} from "@/components/shared/OfflineCockpitProvider";
import { getMetadataBase } from "@/lib/site-url";
import { buildAbsoluteOgImageUrl, SITE_NAME } from "@/lib/social-metadata";

const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const newsreader = Newsreader({
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-editorial",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#09384E" },
    { media: "(prefers-color-scheme: dark)", color: "#062535" },
  ],
};

const FLAGSHIP_OG_URL = buildAbsoluteOgImageUrl("/og/blue-dot.jpg");
const FLAGSHIP_OG_ALT =
  "S/V Sur La Mer — Move the Blue Dot Around the Blue Dot: 9,350 NM voyage from Santa Barbara to the Amalfi Coast across 12 milestones.";

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  applicationName: SITE_NAME,
  title: {
    default: "S/V Sur La Mer — Move the Blue Dot (9,350 NM Santa Barbara to Italy)",
    template: "%s",
  },
  description:
    "Jeff Burton and Kevin Brown chose in their mid-fifties to live now—moving the blue dot off the home screen and around Planet Earth across 9,350 nautical miles aboard S/V Sur La Mer.",
  keywords: [
    "Move the Blue Dot",
    "S/V Sur La Mer",
    "Jeanneau Sun Odyssey 49",
    "bluewater sailing voyage",
    "Santa Barbara to Amalfi Coast",
    "transatlantic sailing",
    "Panama Canal yacht transit",
  ],
  authors: [{ name: "Jeff Burton" }, { name: "Kevin Brown" }],
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: SITE_NAME,
    title: "Move the Blue Dot — S/V Sur La Mer",
    description:
      "9,350 NM from Santa Barbara to Italy’s Amalfi Coast across 12 milestones & 110 anchorages. Berths open!",
    images: [
      {
        url: FLAGSHIP_OG_URL,
        secureUrl: FLAGSHIP_OG_URL,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: FLAGSHIP_OG_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Move the Blue Dot — S/V Sur La Mer",
    description:
      "9,350 NM from Santa Barbara to Italy’s Amalfi Coast across 12 milestones & 110 anchorages. Berths open!",
    images: [
      {
        url: FLAGSHIP_OG_URL,
        width: 1200,
        height: 630,
        alt: FLAGSHIP_OG_ALT,
      },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "Blue Dot",
    statusBarStyle: "black-translucent",
  },
  other: {
    "msapplication-TileColor": "#09384E",
    "msapplication-TileImage": "/icons/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bebasNeue.variable} ${publicSans.variable} ${jetbrainsMono.variable} ${newsreader.variable}`}
      style={{ ['--font-newsreader' as string]: 'var(--font-editorial)' }}
    >
      <body className="min-h-screen flex flex-col bg-[#F2F4E7] text-[#09384E] font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-[#09384E] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#FAFBF4] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <CrewProvider>
          <OfflineCockpitProvider>
            <Navbar />
            <OfflineCockpitStatusBar />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
            <CockpitCompanionDock />
          </OfflineCockpitProvider>
        </CrewProvider>
      </body>
    </html>
  );
}
