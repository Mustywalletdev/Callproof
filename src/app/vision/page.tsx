import type { Metadata } from "next";
import Link from "next/link";
import { VISION, VISION_INTRO, VISION_LINE } from "@/content/vision";

export const metadata: Metadata = {
  title: "Vision · Hitrate",
  description: VISION_LINE,
};

export default function VisionPage() {
  return (
    <div className="pt-6">
      <p className="text-sm font-medium uppercase tracking-widest text-emerald-400">Vision</p>
      <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">Where Hitrate is going</h1>
      <p className="mt-4 max-w-2xl text-zinc-400">{VISION_INTRO}</p>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {VISION.map((v, i) => (
          <div key={v.title} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
            <span className="font-mono text-xs text-zinc-600">{String(i + 1).padStart(2, "0")}</span>
            <h2 className="mt-2 font-medium text-zinc-100">{v.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{v.text}</p>
          </div>
        ))}
      </div>

      <p className="mx-auto mt-20 max-w-3xl text-center text-3xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-5xl">
        {VISION_LINE}
      </p>
      <div className="mt-8 flex justify-center gap-5 text-sm">
        <Link href="/" className="text-emerald-400 hover:text-emerald-300">
          Check a call →
        </Link>
        <Link href="/docs" className="text-zinc-400 hover:text-zinc-200">
          Read the docs →
        </Link>
      </div>
    </div>
  );
}
