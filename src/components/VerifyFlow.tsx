"use client";

import Link from "next/link";
import { useState } from "react";

export function VerifyFlow() {
  const [handle, setHandle] = useState("");
  const [code, setCode] = useState<{ handle: string; code: string; text: string } | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ handle: string; explorer: string; already: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  async function call(path: string, body: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      return d;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const input = "rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-400";
  const btn = "rounded-lg bg-zinc-100 px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-white disabled:opacity-50";

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-900 bg-emerald-950/30 p-6">
        <p className="text-lg font-medium text-zinc-50">@{done.handle} is verified.</p>
        <p className="mt-1 text-sm text-zinc-400">
          {done.already ? "This account was already verified." : "The proof is recorded on Solana."}{" "}
          <a href={done.explorer} target="_blank" rel="noreferrer" className="underline">View the record</a>. You can delete the post now.
        </p>
        <Link href={`/c/${done.handle}`} className="mt-4 inline-block text-sm text-zinc-200 underline">
          Go to your profile →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-zinc-200">1. Your X handle</h2>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = await call("/api/verify/start", { handle });
            if (d) setCode(d);
          }}
        >
          <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@yourhandle" className={input + " flex-1"} required />
          <button disabled={busy} className={btn}>Get my code</button>
        </form>
      </section>

      {code && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-zinc-200">2. Post this from @{code.handle}</h2>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 px-4 py-3 font-mono text-sm text-zinc-100">
            <span>{code.text}</span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(code.text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="shrink-0 text-xs text-zinc-400 hover:text-zinc-100"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <a
            href={`https://x.com/intent/post?text=${encodeURIComponent(code.text)}`}
            target="_blank"
            rel="noreferrer"
            className="self-start text-sm text-zinc-300 underline"
          >
            Open X with this post ready →
          </a>
        </section>
      )}

      {code && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-zinc-200">3. Paste the link to your post</h2>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={async (e) => {
              e.preventDefault();
              const d = await call("/api/verify/check", { handle: code.handle, url });
              if (d) setDone(d);
            }}
          >
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://x.com/yourhandle/status/…" className={input + " flex-1"} required />
            <button disabled={busy} className={btn}>{busy ? "Checking…" : "Verify"}</button>
          </form>
        </section>
      )}

      {error && <p className="rounded-md border border-rose-900 bg-rose-950/50 px-3 py-2 text-sm text-rose-300">{error}</p>}
    </div>
  );
}
