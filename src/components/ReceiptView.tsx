"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Scorecard } from "@/lib/score";
import type { LedgerEntry } from "@/lib/solana";
import { fmtUsdShort, fmtX } from "@/lib/format";
import { CallDetail } from "./CallDetail";

type PostRef = { id: string; ts: number };
type Data = { entry: LedgerEntry; shown: LedgerEntry; card: Scorecard; posts: PostRef[]; explorer: string; scam: boolean };
type From = "first" | "this";

export function ReceiptView() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [from, setFrom] = useState<From>("first");

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/receipt/${id}?from=${from}`, { cache: "no-store" });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error);
        if (!stop) setData(d);
      } catch (e) {
        if (!stop) setError((e as Error).message);
      }
    };
    load();
    const t = setInterval(load, 15000); // live price refresh
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id, from]);

  if (error && !data) return <p className="pt-20 text-center text-zinc-400">{error}</p>;
  if (!data) return <p className="pt-20 text-center text-zinc-500">Loading call…</p>;

  const { card } = data;
  const isFirst = data.posts[0]?.id === data.entry.id;
  const deleted = card.post.status === "missing";
  const switching = (from === "this") !== (data.shown.id === data.entry.id) && !isFirst;
  const link = typeof window !== "undefined" ? window.location.href : "";
  const at = card.entryMc != null ? ` at ${fmtUsdShort(card.entryMc)} mc` : "";
  const shareText = data.scam
    ? `⚠ @${card.post.handle ?? "unknown"} called ${card.token.symbol}${at}. liquidity was pulled after the call: flagged as a scam. verified on solana.`
    : `@${card.post.handle ?? "unknown"} called ${card.token.symbol}${at}. peaked ${fmtX(card.peakX)} after the call, ${fmtX(card.nowX)} now. verified on solana.`;

  return (
    <div className="flex flex-col gap-4">
      {data.posts.length > 1 && (
        <RepeatBar
          handle={data.entry.h}
          symbol={data.entry.s}
          posts={data.posts}
          current={data.entry.id}
          isFirst={isFirst}
          from={from}
          busy={switching}
          onFrom={setFrom}
        />
      )}
      {data.scam && (
        <div className="rounded-xl border border-amber-800/70 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
          <span className="font-medium">⚠ Scam warning.</span> Liquidity was pulled from this token&apos;s pool (under $100
          left), so its price can&apos;t be traded and its multiples aren&apos;t real. Hitrate counts this call as a miss.
        </div>
      )}
      {deleted && (
        <div className="rounded-xl border border-rose-900/70 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          <span className="font-medium">Post deleted.</span> @{card.post.handle ?? "the caller"} deleted this post or made it
          private after it was recorded. The call stays on Solana and still counts.
        </div>
      )}
      <div className={switching ? "opacity-50 transition-opacity" : "transition-opacity"}>
        <CallDetail card={card} sig={data.shown.sig} explorer={data.explorer} live={!data.scam} scam={data.scam} />
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {deleted ? (
          <span className="cursor-not-allowed rounded-lg border border-zinc-800 px-4 py-2 text-zinc-500" title="Deleted on X">
            Original post (deleted)
          </span>
        ) : (
          <a
            href={`https://x.com/${card.post.handle ?? "i"}/status/${card.post.id}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-zinc-400"
          >
            Original post
          </a>
        )}
        {card.post.handle && (
          <a
            href={`https://x.com/${card.post.handle}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-zinc-400"
          >
            @{card.post.handle} on X
          </a>
        )}
        <a
          href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(link)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-zinc-400"
        >
          Share on X
        </a>
        <a
          href={`/api/image/call/${card.post.id}`}
          download={`${card.token.symbol}-call.png`}
          className="rounded-lg border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-zinc-400"
        >
          Download card
        </a>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-lg border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-zinc-400"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="text-xs text-zinc-500">
        The entry price is fixed onchain at the time of recording. Peak, low and current values update live.
      </p>
    </div>
  );
}

const gap = (sec: number) => {
  if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))}m`;
  if (sec < 86400) return `${Math.round(sec / 3600)}h`;
  return `${Math.round(sec / 86400)}d`;
};

// Shown when a caller posted the same token more than once. Only the first
// post counts as the call. A later post can be viewed from its own time.
function RepeatBar({
  handle,
  symbol,
  posts,
  current,
  isFirst,
  from,
  busy,
  onFrom,
}: {
  handle: string | null;
  symbol: string;
  posts: PostRef[];
  current: string;
  isFirst: boolean;
  from: From;
  busy: boolean;
  onFrom: (f: From) => void;
}) {
  const first = posts[0];
  const later = posts.slice(1);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-3 text-sm">
      <div className="text-zinc-400">
        <span className="text-zinc-200">@{handle ?? "unknown"}</span> posted ${symbol} {posts.length} times.{" "}
        {isFirst ? (
          <>
            This is the first post, so it&apos;s the call that counts. Later:{" "}
            {later.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ", "}
                <Link href={`/r/${p.id}`} className="text-zinc-300 underline hover:text-zinc-100">
                  {gap(p.ts - first.ts)} after
                </Link>
              </span>
            ))}
          </>
        ) : (
          <>
            The first post counts as the call.{" "}
            <Link href={`/r/${first.id}`} className="text-zinc-300 underline hover:text-zinc-100">
              Open it
            </Link>
            {" · "}this one came {gap((posts.find((p) => p.id === current)?.ts ?? first.ts) - first.ts)} later.
          </>
        )}
      </div>
      {!isFirst && (
        <div className="inline-flex rounded-lg border border-zinc-800 p-0.5 text-xs" aria-busy={busy}>
          {(["first", "this"] as const).map((f) => (
            <button
              key={f}
              onClick={() => onFrom(f)}
              className={`rounded-md px-3 py-1.5 ${from === f ? "bg-zinc-800 text-zinc-50" : "text-zinc-400 hover:text-zinc-200"}`}
            >
              {f === "first" ? "From first call" : "From this call"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
