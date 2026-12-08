import Link from "next/link";
import type { Scorecard } from "@/lib/score";
import { fmtPrice, fmtTime, fmtUsdShort, fmtX, toneX } from "@/lib/format";
import { Sparkline } from "./Sparkline";
import { CopyAddress } from "./CopyAddress";

export function CallDetail({
  card,
  sig,
  explorer,
  live,
  scam,
}: {
  card: Scorecard;
  scam?: boolean;
  sig?: string | null;
  explorer?: string | null;
  live?: boolean;
}) {
  const handle = card.post.handle;
  const hasMc = card.entryMc != null;
  const lowX = card.lowPrice == null ? null : card.lowPrice / card.entryPrice;

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
        <div className="flex items-center gap-3">
          {card.token.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.token.imageUrl} alt="" className="h-8 w-8 rounded-full" />
          )}
          <div>
            <div className="text-lg font-semibold text-zinc-50">
              ${card.token.symbol} <span className="text-sm font-normal text-zinc-500">{card.token.name}</span>
            </div>
            <CopyAddress address={card.token.address} />
          </div>
        </div>
        <div className="text-sm sm:text-right">
          <div className="text-zinc-300">
            called by{" "}
            {handle ? (
              <Link href={`/c/${handle}`} className="font-medium text-zinc-50 hover:underline">
                @{handle}
              </Link>
            ) : (
              "unknown"
            )}
          </div>
          <div className="text-xs text-zinc-500">{fmtTime(card.callSec)}</div>
        </div>
      </div>

      {card.matchedBy === "cashtag" && (
        <div className="border-b border-zinc-800 bg-amber-950/30 px-5 py-2 text-xs text-amber-300">
          Token matched by ticker. Check it&apos;s the right one.
        </div>
      )}

      {/* The answer first: how high it went and where it is now. */}
      <div className="grid grid-cols-2 divide-x divide-zinc-800 border-b border-zinc-800">
        {scam ? (
          <>
            <Stat label="Peak since call" value="⚠ Scam" tone="text-amber-400" sub={`shows ${fmtX(card.peakX)}, not tradable`} big />
            <Stat label="Now" value="⚠ Scam" tone="text-amber-400" sub="liquidity pulled" big />
          </>
        ) : (
          <>
            <Stat
              label="Peak since call"
              value={fmtX(card.peakX)}
              tone={toneX(card.peakX)}
              sub={card.peakAt != null ? `${dur(card.peakAt - card.callSec)} after call` : undefined}
              big
            />
            <Stat label="Now" value={fmtX(card.nowX)} tone={toneX(card.nowX)} sub={`low ${fmtX(lowX)}`} big live={live} />
          </>
        )}
      </div>

      {/* The working: market cap (or price) at the call, at the peak and now. */}
      <div className="grid grid-cols-3 gap-2 border-b border-zinc-800 px-5 py-3 font-mono text-sm sm:flex sm:items-baseline sm:gap-3">
        <Step label={hasMc ? "Called at" : "Price at call"} value={hasMc ? fmtUsdShort(card.entryMc) : fmtPrice(card.entryPrice)} />
        <span className="hidden text-zinc-600 sm:inline">→</span>
        <Step label={hasMc ? "Peak mc" : "Peak"} value={hasMc ? fmtUsdShort(card.peakMc) : fmtPrice(card.peakPrice)} />
        <span className="hidden text-zinc-600 sm:inline">→</span>
        <Step label={hasMc ? "Mc now" : "Now"} value={hasMc ? fmtUsdShort(card.nowMc) : fmtPrice(card.currentPrice)} />
      </div>

      <div className="px-5 pt-4 pb-2">
        <Sparkline
          points={card.chart}
          entry={card.entryPrice}
          pre={card.preChart}
          callAt={card.callSec}
          callLabel={`${fmtTime(card.callSec)} · ${hasMc ? fmtUsdShort(card.entryMc) + " mc" : fmtPrice(card.entryPrice)}`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 px-5 py-3 text-xs text-zinc-500">
        <span>
          {sig ? (
            <>
              <span className="text-emerald-400">●</span> Recorded on Solana{" "}
              {explorer ? (
                <a href={explorer} target="_blank" rel="noreferrer" className="font-mono text-zinc-400 underline">
                  {sig.slice(0, 12)}…
                </a>
              ) : (
                <span className="font-mono">{sig.slice(0, 12)}…</span>
              )}
            </>
          ) : (
            "Preview. Not recorded yet."
          )}
        </span>
        <span>
          Data by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline">
            CoinGecko API
          </a>
        </span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "text-zinc-100",
  sub,
  big,
  live,
}: {
  label: string;
  value: string;
  tone?: string;
  sub?: string;
  big?: boolean;
  live?: boolean;
}) {
  return (
    <div className="px-5 py-4">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className={`mt-1 font-mono ${big ? "text-3xl font-semibold sm:text-4xl" : "text-lg"} ${tone}`}>
        {value}
        {live && <span className="ml-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500 align-middle" />}
      </div>
      {sub && <div className="mt-1 text-xs text-zinc-500">{sub}</div>}
    </div>
  );
}

function Step({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col whitespace-nowrap sm:block">
      <span className="font-sans text-xs text-zinc-500">{label}</span> <span className="text-zinc-100">{value}</span>
    </span>
  );
}

export function dur(sec: number): string {
  if (sec < 3600) return Math.max(1, Math.round(sec / 60)) + "m";
  if (sec < 86400 * 2) return Math.round(sec / 3600) + "h";
  return Math.round(sec / 86400) + "d";
}
