import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackButton } from "@/components/BackButton";
import { LogoMark } from "@/components/Logo";
import { SiteNav } from "@/components/SiteNav";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";


const title = "Hitrate: the Dexscreener for callers";
const description =
  "Every token call on X, priced at the minute it was posted and recorded on Solana. See each caller's hit rate, peak and now. Data by CoinGecko API.";

export const metadata: Metadata = {
  metadataBase: new URL("https://hitratexyz.vercel.app"),
  title,
  description,
  applicationName: "Hitrate",
  openGraph: { title, description, siteName: "Hitrate", type: "website", url: "/" },
  twitter: { card: "summary", title, description },
  keywords: ["token calls", "crypto callers", "KOL track record", "Solana", "CoinGecko", "memecoins", "hit rate"],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-zinc-900 px-5 py-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-zinc-100">
            <LogoMark className="h-7 w-7" />
            hitrate
          </Link>
          <SiteNav />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-6 pb-16">
          <Suspense fallback={null}>
            <BackButton />
          </Suspense>
          {children}
        </main>
        <footer className="border-t border-zinc-800/80 py-6 text-center text-xs text-zinc-500">
          Data by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="text-zinc-300 underline">
            CoinGecko API
          </a>{" "}
          · Verified on Solana
        </footer>
      </body>
    </html>
  );
}
