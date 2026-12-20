import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/navigation/Navbar";
import Footer from "@/components/navigation/Footer";

export const metadata: Metadata = {
  title: "S/V Sur La Mer — Santa Barbara to Italy (9,350 NM Expedition)",
  description:
    "Join the bluewater expedition of S/V Sur La Mer (Jeanneau Sun Odyssey 49) sailing 9,350 NM from Santa Barbara to the Amalfi Coast across 12 ports and 30+ anchorages.",
  keywords: [
    "S/V Sur La Mer",
    "Jeanneau 49",
    "bluewater sailing",
    "transatlantic",
    "Santa Barbara to Italy",
    "Panama Canal",
    "Azores crossing",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#081726] text-slate-100 antialiased flex flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
