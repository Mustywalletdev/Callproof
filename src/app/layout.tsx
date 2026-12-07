import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackButton } from "@/components/BackButton";
import { LogoMark } from "@/components/Logo";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";


const title = "Hitrate: the Dexscreener for callers";
const description =
  "The Dexscreener for callers. Paste a call from X: Hitrate prices the token at the minute it was posted, tracks it since and records the result on Solana.";

export const metadata: Metadata = {
  metadataBase: new URL("https://hitratexyz.vercel.app"),
  title,
  description,
  applicationName: "Hitrate",
  openGraph: { title, description, siteName: "Hitrate", type: "website", url: "/" },
  twitter: { card: "summary", title, description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-zinc-900 px-5 py-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-zinc-100">
            <LogoMark className="h-7 w-7" />
            hitrate
          </Link>
          <nav className="flex w-full flex-wrap gap-x-4 gap-y-1.5 text-sm whitespace-nowrap text-zinc-400 sm:w-auto sm:gap-x-5">
            <Link href="/leaderboard" className="hover:text-zinc-100">
              Leaderboard
            </Link>
            <Link href="/calls" className="hover:text-zinc-100">
              Calls
            </Link>
            <Link href="/verify" className="hover:text-zinc-100">
              Verify
            </Link>
            <Link href="/docs" className="hover:text-zinc-100">
              Docs
            </Link>
            <Link href="/vision" className="hover:text-zinc-100">
              Vision
            </Link>
            <Link href="/about" className="hover:text-zinc-100">
              How it works
            </Link>
          </nav>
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
