"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { LiveReceipt } from "@/lib/ledger";
import { VISION_LINE } from "@/content/vision";
import { Hint } from "./Hint";
import {
  callerStats,
  inPeriod,
  isRanked,
  MIN_CALLS,
  PERIODS,
  type CallerStats,
  type Period,
} from "@/lib/stats";
import { ago, fmtPrice, fmtUsdShort, fmtX, toneX } from "@/lib/format";

type Data = {
  receipts: LiveReceipt[];
  leaderboard: CallerStats[];
  ledger: { address: string; cluster: string; explorer: string };
  verified: string[];
};

export const Check = () => (
  <span
    title="Verified owner of this X account"
    className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-500 align-middle text-[10px] font-bold text-white"
  >
    ✓
  </span>
);

export function useLedger(pollMs = 20000) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch("/api/receipts", { cache: "no-store" });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error);
        if (!stop) setData(d);
      } catch (e) {
        if (!stop) setError((e as Error).message);
      }
    };
    load();
    const t = setInterval(load, pollMs);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pollMs]);
  return { data, error };
}

export function PeriodTabs({
  value,
  onChange,
}: {
  value: Period;
  onChange: (p: Period) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-zinc-800 p-0.5 text-xs">
      {PERIODS.map((p) => (
        <button
          key={p.id}
          onClick={() => onChange(p.id)}
          className={`rounded-md px-3 py-1.5 ${value === p.id ? "bg-zinc-800 text-zinc-50" : "text-zinc-400 hover:text-zinc-200"}`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function Board() {
  const { data, error } = useLedger();
  const [period, setPeriod] = useState<Period>("all");
  if (error)
    return (
      <p className="text-center text-sm text-zinc-500">
        Couldn&apos;t load calls: {error}
      </p>
    );
  if (!data)
    return <p className="text-center text-sm text-zinc-500">Loading calls…</p>;
  const calls = inPeriod(data.receipts, period);
  return (
    <div className="flex flex-col gap-10">
      <section id="leaderboard">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-zinc-200">Top callers</h2>
          <PeriodTabs value={period} onChange={setPeriod} />
        </div>
        <Leaderboard
          rows={callerStats(calls)}
          verified={data.verified}
          limit={HOME_ROWS}
        />
        <MoreLink href="/leaderboard">Full leaderboard</MoreLink>
      </section>
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-6 py-8 text-center">
        <p className="mx-auto max-w-2xl text-xl font-semibold leading-snug tracking-tight text-zinc-50 sm:text-2xl">
          {VISION_LINE}
        </p>
        <Link
          href="/vision"
          className="mt-3 inline-block text-sm text-emerald-400 hover:text-emerald-300"
        >
          See where Hitrate is going →
        </Link>
      </section>
      <section id="latest">
        <h2 className="mb-3 text-sm font-medium text-zinc-200">Latest calls</h2>
        <CallTable receipts={data.receipts.slice(0, HOME_ROWS)} showCaller />
        <MoreLink href="/calls">View all calls</MoreLink>
      </section>
      <LedgerNote ledger={data.ledger} />
    </div>
  );
}

const HOME_ROWS = 10;

export const MoreLink = ({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) => (
  <div className="mt-3 text-right">
    <Link
      href={href}
      className="text-sm text-emerald-400 hover:text-emerald-300"
    >
      {children} →
    </Link>
  </div>
);

export const LedgerNote = ({ ledger }: { ledger: Data["ledger"] }) => (
  <p className="text-xs text-zinc-500">
    Every call is recorded from one public wallet on Solana {ledger.cluster}.{" "}
    <a
      href={ledger.explorer}
      target="_blank"
      rel="noreferrer"
      className="underline"
    >
      Verify on the explorer
    </a>
    .
  </p>
);

export const HIT_RATE_HINT = "Share of calls that reached 2x after the call";
export const SCAM_HINT =
  "Liquidity was pulled from this token's pool, so its price can't be traded. Counted as a miss.";

export const ScamTag = ({ text = "Scam" }: { text?: string }) => (
  <span
    title={SCAM_HINT}
    className="inline-flex items-center gap-1 rounded-md border border-amber-800/70 bg-amber-950/40 px-1.5 py-0.5 font-sans text-[11px] font-medium whitespace-nowrap text-amber-300"
  >
    ⚠ {text}
  </span>
);

const scamText = (n: number) => `${n} scam ${n === 1 ? "call" : "calls"}`;

const th = "px-4 py-2.5 text-left text-xs font-normal text-zinc-500";
const td = "px-4 py-3";

// Makes a whole table row open `href`. Ctrl, Cmd or middle click opens a new
// tab, and Enter works from the keyboard. Links inside the row keep their own target.
export function useRowLink() {
  const router = useRouter();
  return (href: string) => ({
    role: "link",
    tabIndex: 0,
    className:
      "cursor-pointer hover:bg-zinc-900/70 focus:bg-zinc-900/70 focus:outline-none",
    onClick: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input")) return;
      if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
      else router.push(href);
    },
    onAuxClick: (e: React.MouseEvent) => {
      if (e.button === 1 && !(e.target as HTMLElement).closest("a"))
        window.open(href, "_blank");
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter") router.push(href);
    },
  });
}

export function Leaderboard({
  rows,
  verified = [],
  limit,
}: {
  rows: CallerStats[];
  verified?: string[];
  limit?: number;
}) {
  const rowLink = useRowLink();
  if (!rows.length) return <Empty text="No calls in this period." />;
  const shown = limit ? rows.slice(0, limit) : rows;
  const rank = (r: CallerStats, i: number) =>
    isRanked(r) ? String(i + 1) : "–";
  const dim = (r: CallerStats) => (isRanked(r) ? "" : " opacity-60");
  const unrankedTitle = (r: CallerStats) =>
    isRanked(r) ? undefined : `Ranked after ${MIN_CALLS} calls`;
  const Handle = ({ r }: { r: CallerStats }) => (
    <>
      <Link
        href={`/c/${r.handle}`}
        className="font-medium text-zinc-100 hover:underline"
      >
        @{r.handle}
      </Link>
      {verified.includes(r.handle.toLowerCase()) && <Check />}
    </>
  );
  const Best = ({ r }: { r: CallerStats }) =>
    r.best ? (
      <Link href={`/r/${r.best.id}`} className="hover:underline">
        <span className="text-zinc-400">${r.best.s}</span>{" "}
        <span className={toneX(r.best.peakX)}>{fmtX(r.best.peakX)}</span>
      </Link>
    ) : (
      <>n/a</>
    );
  return (
    <>
      {/* Phones: one card per caller. */}
      <ul className="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 sm:hidden">
        <li className="flex justify-between bg-zinc-900/60 px-4 py-2 text-xs text-zinc-500">
          <span>Caller</span>
          <span>
            Hit rate
            <Hint text={HIT_RATE_HINT} />
          </span>
        </li>
        {shown.map((r, i) => (
          <li
            key={r.handle}
            {...rowLink(`/c/${r.handle}`)}
            className={rowLink("").className + " px-4 py-3" + dim(r)}
            title={unrankedTitle(r)}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-baseline">
                <span className="w-6 shrink-0 font-mono text-sm text-zinc-500">
                  {rank(r, i)}
                </span>
                <span className="truncate">
                  <Handle r={r} />
                </span>
              </div>
              <span className="shrink-0 font-mono text-lg text-zinc-100">
                {Math.round(r.hitRate * 100)}%
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-[3.5rem_5rem_1fr] gap-x-3 pl-6 font-mono text-sm">
              <dt className="font-sans text-[10px] tracking-wider text-zinc-600 uppercase">
                Calls
              </dt>
              <dt className="font-sans text-[10px] tracking-wider text-zinc-600 uppercase">
                Median
              </dt>
              <dt className="font-sans text-[10px] tracking-wider text-zinc-600 uppercase">
                Best call
              </dt>
              <dd className="text-zinc-300">{r.calls}</dd>
              <dd className={toneX(r.medianPeakX)}>{fmtX(r.medianPeakX)}</dd>
              <dd className="truncate text-zinc-500">
                <Best r={r} />
              </dd>
            </dl>
            {r.scams > 0 && (
              <div className="mt-2 pl-6">
                <ScamTag text={scamText(r.scams)} />
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-zinc-800 sm:block">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/60">
            <tr>
              <th className={th}>#</th>
              <th className={th}>Caller</th>
              <th className={th + " text-right"}>Calls</th>
              <th className={th + " text-right whitespace-nowrap"}>
                Hit rate
                <Hint text={HIT_RATE_HINT} />
              </th>
              <th className={th + " text-right"}>Median peak</th>
              <th className={th + " text-right"}>Best call</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {shown.map((r, i) => (
              <tr
                key={r.handle}
                {...rowLink(`/c/${r.handle}`)}
                className={rowLink("").className + dim(r)}
                title={unrankedTitle(r)}
              >
                <td className={td + " w-10 font-mono text-zinc-500"}>
                  {rank(r, i)}
                </td>
                <td className={td}>
                  <Handle r={r} />
                  {r.scams > 0 && (
                    <span className="ml-2">
                      <ScamTag text={scamText(r.scams)} />
                    </span>
                  )}
                </td>
                <td className={td + " text-right font-mono text-zinc-300"}>
                  {r.calls}
                </td>
                <td className={td + " text-right font-mono text-zinc-300"}>
                  {Math.round(r.hitRate * 100)}%
                </td>
                <td
                  className={
                    td + " text-right font-mono " + toneX(r.medianPeakX)
                  }
                >
                  {fmtX(r.medianPeakX)}
                </td>
                <td className={td + " text-right font-mono"}>
                  <Best r={r} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function CallTable({
  receipts,
  showCaller,
}: {
  receipts: LiveReceipt[];
  showCaller?: boolean;
}) {
  const rowLink = useRowLink();
  if (!receipts.length) return <Empty text="No calls in this period." />;
  const calledAt = (r: LiveReceipt) =>
    r.entryMc != null ? fmtUsdShort(r.entryMc) : fmtPrice(r.p);
  return (
    <>
      {/* Phones: one card per call. */}
      <ul className="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 sm:hidden">
        {receipts.map((r) => (
          <li
            key={r.id}
            {...rowLink(`/r/${r.id}`)}
            className={rowLink("").className + " px-4 py-3"}
          >
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0 truncate">
                <Link
                  href={`/r/${r.id}`}
                  className="font-mono font-medium text-zinc-100 hover:underline"
                >
                  ${r.s}
                </Link>
                {showCaller && (
                  <Link
                    href={`/c/${r.h}`}
                    className="ml-2 text-sm text-zinc-400 hover:underline"
                  >
                    @{r.h || "unknown"}
                  </Link>
                )}
              </div>
              {r.scam ? (
                <ScamTag />
              ) : (
                <span className="shrink-0 font-mono">
                  <span className="text-xs text-zinc-500">peak </span>
                  <span className={toneX(r.peakX)}>{fmtX(r.peakX)}</span>
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-3 font-mono text-xs text-zinc-500">
              <span className="truncate">
                {ago(r.ts)} ago · at {calledAt(r)}
              </span>
              <span className="shrink-0">
                {r.scam ? (
                  "liquidity pulled"
                ) : (
                  <>
                    now <span className={toneX(r.nowX)}>{fmtX(r.nowX)}</span>
                  </>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-zinc-800 sm:block">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/60">
            <tr>
              <th className={th}>Token</th>
              {showCaller && <th className={th}>Caller</th>}
              <th className={th}>Called</th>
              <th className={th + " text-right"}>Called at</th>
              <th className={th + " text-right"}>Peak</th>
              <th className={th + " text-right"}>Now</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {receipts.map((r) => (
              <tr key={r.id} {...rowLink(`/r/${r.id}`)}>
                <td className={td}>
                  <Link
                    href={`/r/${r.id}`}
                    className="font-mono font-medium text-zinc-100 hover:underline"
                  >
                    ${r.s}
                  </Link>
                </td>
                {showCaller && (
                  <td className={td}>
                    <Link
                      href={`/c/${r.h}`}
                      className="text-zinc-300 hover:underline"
                    >
                      @{r.h || "unknown"}
                    </Link>
                  </td>
                )}
                <td
                  className={
                    td + " font-mono text-xs whitespace-nowrap text-zinc-500"
                  }
                >
                  {ago(r.ts)} ago
                </td>
                <td className={td + " text-right font-mono text-zinc-300"}>
                  {calledAt(r)}
                </td>
                {r.scam ? (
                  <td colSpan={2} className={td + " text-right"}>
                    <ScamTag text="Scam · liquidity pulled" />
                  </td>
                ) : (
                  <>
                    <td
                      className={td + " text-right font-mono " + toneX(r.peakX)}
                    >
                      {fmtX(r.peakX)}
                    </td>
                    <td
                      className={td + " text-right font-mono " + toneX(r.nowX)}
                    >
                      {fmtX(r.nowX)}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const Empty = ({ text }: { text: string }) => (
  <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-8 text-center text-sm text-zinc-500">
    {text}
  </div>
);
