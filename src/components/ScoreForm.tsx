"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Scorecard } from "@/lib/score";
import { CallDetail } from "./CallDetail";

export function ScoreForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState<null | "score" | "record">(null);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<Scorecard | null>(null);
  const [recorded, setRecorded] = useState<string | null>(null);

  async function post(path: string) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url, token: token || undefined }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Something went wrong");
    return data;
  }

  async function score(e: React.FormEvent) {
    e.preventDefault();
    setBusy("score");
    setError(null);
    setCard(null);
    try {
      const data = await post("/api/score");
      // Recorded just now (token from the contract address) or recorded before:
      // go straight to the live call page.
      if (data.recorded) {
        router.push(`/r/${data.card.post.id}`);
        return; // keep the busy state while the page loads
      }
      setCard(data.card);
      setRecorded(null);
      if (data.recordError) setError(data.recordError);
      setBusy(null);
    } catch (err) {
      setError((err as Error).message);
      if (/token box/.test((err as Error).message)) setShowToken(true);
      setBusy(null);
    }
  }

  async function record() {
    setBusy("record");
    setError(null);
    try {
      const data = await post("/api/record");
      router.push(`/r/${data.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <div>
      <form onSubmit={score} className="mx-auto flex max-w-2xl flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              // A token typed for another post must not carry over to this one.
              if (token) setToken("");
            }}
            placeholder="paste a call from X: https://x.com/…/status/…"
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-400"
            required
          />
          <button
            disabled={busy != null}
            className="rounded-lg bg-zinc-100 px-6 py-3 text-sm font-semibold text-zinc-900 hover:bg-white disabled:opacity-50"
          >
            {busy === "score" ? "Checking…" : "Check call"}
          </button>
        </div>
        {showToken && (
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="token contract address or $TICKER (optional)"
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-400"
          />
        )}
        <div className="flex items-center justify-between text-xs">
          {showToken ? (
            <span />
          ) : (
            <button type="button" onClick={() => setShowToken(true)} className="text-zinc-500 hover:text-zinc-300">
              + set the token manually
            </button>
          )}
          <Link href="/bulk" className="text-zinc-400 hover:text-zinc-200">
            Paste many calls →
          </Link>
        </div>
        {error && <p className="rounded-md border border-rose-900 bg-rose-950/50 px-3 py-2 text-sm text-rose-300">{error}</p>}
      </form>

      {card && (
        <div className="mx-auto mt-10 flex max-w-4xl flex-col items-start gap-4 text-left">
          <CallDetail card={card} sig={recorded} />
          {card.matchedBy !== "address" && card.post.status === "found" && (
            <p className="text-sm text-zinc-400">
              {card.matchedBy === "cashtag"
                ? `Matched by ticker $${card.token.symbol}. Check it's the right token before recording.`
                : "Token entered by hand. Check it's the right one before recording."}
            </p>
          )}
          {recorded ? (
            <a href={`/r/${card.post.id}`} className="text-sm text-zinc-300 underline">
              Already recorded. Open the live page →
            </a>
          ) : card.post.status !== "found" ? (
            <p className="text-sm text-zinc-400">
              {card.post.status === "missing"
                ? "This post can't be found on X (deleted, private or not a real post), so it can only be checked, not recorded."
                : "Couldn't reach X to confirm this post exists. Check it again in a minute to record it."}
            </p>
          ) : (
            <button
              onClick={record}
              disabled={busy != null}
              className="rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy === "record" ? "Writing to Solana…" : "Record on Solana"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
