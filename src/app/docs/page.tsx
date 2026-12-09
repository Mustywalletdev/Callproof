import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DOCS } from "@/content/docs";

export const metadata: Metadata = {
  title: "Docs · Hitrate",
  description: "How Hitrate prices every token call on X at the minute it was posted, scores it and records it on Solana.",
};

type Block = { kind: "p"; text: string } | { kind: "ul" | "ol"; items: string[] };
type Section = { id: string; title: string; blocks: Block[] };

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function parse(md: string): Section[] {
  const sections: Section[] = [];
  for (const raw of md.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      const title = line.slice(3);
      sections.push({ id: slug(title), title, blocks: [] });
      continue;
    }
    const blocks = sections[sections.length - 1]?.blocks;
    if (!blocks) continue;
    const list = line.startsWith("* ") ? "ul" : /^\d+\.\s/.test(line) ? "ol" : null;
    if (!list) {
      blocks.push({ kind: "p", text: line });
      continue;
    }
    const text = list === "ul" ? line.slice(2) : line.replace(/^\d+\.\s/, "");
    const last = blocks[blocks.length - 1];
    if (last && last.kind === list) last.items.push(text);
    else blocks.push({ kind: list, items: [text] });
  }
  return sections;
}

// [text](url) becomes a link. Site paths stay in the tab, others open a new one.
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const [, label, href] = m;
    out.push(
      href.startsWith("/") ? (
        <Link key={m.index} href={href} className="text-emerald-400 hover:underline">
          {label}
        </Link>
      ) : (
        <a key={m.index} href={href} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
          {label}
        </a>
      ),
    );
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

// List items open with a short lead sentence ("Check a call."), shown in bold.
function item(text: string): ReactNode {
  const m = text.match(/^(.+?[.?])\s(.+)$/);
  if (!m || m[1].length > 80) return inline(text);
  return (
    <>
      <span className="font-medium text-zinc-100">{inline(m[1])}</span> {inline(m[2])}
    </>
  );
}

export default function DocsPage() {
  const sections = parse(DOCS);
  return (
    <div className="mx-auto max-w-3xl pt-6">
      <h1 className="text-3xl font-semibold text-zinc-50">Docs</h1>
      <p className="mt-3 text-zinc-400">
        The Dexscreener for callers: every token call on X, priced at the minute it was posted and recorded on Solana.
      </p>

      <nav aria-label="Contents" className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <h2 className="text-xs font-medium uppercase tracking-widest text-zinc-500">Contents</h2>
        <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-zinc-300 hover:text-emerald-400">
                <span className="mr-2 font-mono text-xs text-zinc-600">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-4 flex flex-col">
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-6 border-b border-zinc-900 py-8 last:border-b-0">
            <h2 className="text-xl font-semibold text-zinc-50">
              <a href={`#${s.id}`} className="hover:text-emerald-400">
                {s.title}
              </a>
            </h2>
            <div className="mt-3 flex flex-col gap-3 text-[15px] leading-relaxed text-zinc-400">
              {s.blocks.map((b, i) =>
                b.kind === "p" ? (
                  <p key={i}>{inline(b.text)}</p>
                ) : b.kind === "ul" ? (
                  <ul key={i} className="flex list-disc flex-col gap-2 pl-5 marker:text-zinc-600">
                    {b.items.map((t, j) => (
                      <li key={j}>{item(t)}</li>
                    ))}
                  </ul>
                ) : (
                  <ol key={i} className="flex list-decimal flex-col gap-2 pl-5 marker:font-mono marker:text-zinc-600">
                    {b.items.map((t, j) => (
                      <li key={j}>{item(t)}</li>
                    ))}
                  </ol>
                ),
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
