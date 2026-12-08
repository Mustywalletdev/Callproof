"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CallTable, Check, HIT_RATE_HINT, PeriodTabs, SCAM_HINT, useLedger } from "./Board";
import { Hint } from "./Hint";
import { callerStats, inPeriod, type Period } from "@/lib/stats";
import { fmtX, toneX } from "@/lib/format";

export function CallerView() {
  const { handle } = useParams<{ handle: string }>();
  const { data, error } = useLedger();
  const [period, setPeriod] = useState<Period>("all");
  if (error) return <p className="pt-20 text-center text-zinc-400">{error}</p>;
  if (!data) return <p className="pt-20 text-center text-zinc-500">Loading…</p>;

  const h = decodeURIComponent(handle).toLowerCase();
  const all = data.receipts.filter((r) => (r.h || "").toLowerCase() === h);
  if (!all.length) return <p className="pt-20 text-center text-zinc-400">No calls recorded for @{handle} yet.</p>;
  const calls = inPeriod(all, period);
  const stats = callerStats(calls)[0];
  const name = all[0].h || handle;
  const isVerified = data.verified.includes(name.toLowerCase());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-50">
            @{name}
            {isVerified && <Check />}
          </h1>
          {!isVerified && (
            <Link href="/verify" className="block text-xs text-zinc-500 hover:text-zinc-300">
              Is this you? Verify your account →
            </Link>
          )}
          <a href={`https://x.com/${name}`} target="_blank" rel="noreferrer" className="mt-1 block text-sm text-zinc-500 hover:underline">
            x.com/{name}
          </a>
        </div>
        <div className="flex items-center gap-2">
          <PeriodTabs value={period} onChange={setPeriod} />
          <a
            href={`/api/image/report/${encodeURIComponent(name)}?period=${period}`}
            download={`${name}-${period}-calls.png`}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-500"
          >
            Download report
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-zinc-800 sm:grid-cols-4">
        <Stat label="Calls" value={String(stats?.calls ?? 0)} />
        <Stat
          label="Hit rate"
          hint={HIT_RATE_HINT}
          value={stats ? `${Math.round(stats.hitRate * 100)}%` : "n/a"}
        />
        <Stat label="Median peak" value={fmtX(stats?.medianPeakX)} tone={toneX(stats?.medianPeakX)} />
        <Stat
          label="Best call"
          value={stats?.best ? fmtX(stats.best.peakX) : "n/a"}
          tone={toneX(stats?.best?.peakX)}
          sub={stats?.best ? <Link href={`/r/${stats.best.id}`} className="hover:underline">${stats.best.s}</Link> : undefined}
        />
      </div>

      {stats && stats.scams > 0 && (
        <div className="rounded-xl border border-amber-800/70 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
          <span className="font-medium">
            ⚠ Caution: {stats.scams} of these calls {stats.scams === 1 ? "is a token" : "are tokens"} whose liquidity was pulled.
          </span>{" "}
          {SCAM_HINT}
        </div>
      )}

      <CallTable receipts={calls} />
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "text-zinc-100",
  sub,
  hint,
}: {
  label: string;
  value: string;
  tone?: string;
  sub?: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="border-zinc-800 px-5 py-4 [&:not(:first-child)]:border-l">
      <div className="text-xs text-zinc-500">
        {label}
        {hint && <Hint text={hint} />}
      </div>
      <div className={"mt-1 font-mono text-2xl " + tone}>{value}</div>
      {sub && <div className="mt-0.5 font-mono text-xs text-zinc-400">{sub}</div>}
    </div>
  );
}
