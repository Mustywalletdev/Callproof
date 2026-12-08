// Pure stats, safe to use on the server and in the browser.
import type { LiveReceipt } from "./ledger";

export type CallerStats = {
  handle: string;
  calls: number;
  hit2x: number; // calls that reached 2x at some point after the call
  scams: number; // calls on tokens whose liquidity was pulled
  hitRate: number;
  medianPeakX: number | null;
  inProfitNow: number;
  best: LiveReceipt | null;
  worst: LiveReceipt | null;
};

export type Period = "24h" | "7d" | "30d" | "all";
export const PERIODS: { id: Period; label: string; sec: number }[] = [
  { id: "24h", label: "24h", sec: 86400 },
  { id: "7d", label: "7d", sec: 7 * 86400 },
  { id: "30d", label: "30d", sec: 30 * 86400 },
  { id: "all", label: "All time", sec: Infinity },
];

export function inPeriod<T extends { ts: number }>(list: T[], period: Period, nowSec = Date.now() / 1000): T[] {
  const p = PERIODS.find((x) => x.id === period)!;
  return list.filter((r) => nowSec - r.ts <= p.sec);
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function callerStats(receipts: LiveReceipt[]): CallerStats[] {
  const by = new Map<string, LiveReceipt[]>();
  for (const r of receipts) {
    const h = (r.h || "unknown").toLowerCase();
    by.set(h, [...(by.get(h) ?? []), r]);
  }
  const out: CallerStats[] = [];
  for (const list of by.values()) {
    // A call on a rugged token (liquidity pulled) counts as a miss at 1x: its
    // price can't be traded, so its multiples mean nothing.
    const peakOf = (r: LiveReceipt) => (r.scam ? 1 : r.peakX);
    const withPeak = list.filter((r) => peakOf(r) != null);
    const hit2x = withPeak.filter((r) => (peakOf(r) as number) >= 2).length;
    const sorted = list.filter((r) => !r.scam && r.peakX != null).sort((a, b) => (b.peakX as number) - (a.peakX as number));
    out.push({
      handle: list[0].h || "unknown",
      calls: list.length,
      hit2x,
      scams: list.filter((r) => r.scam).length,
      hitRate: withPeak.length ? hit2x / withPeak.length : 0,
      medianPeakX: median(withPeak.map((r) => peakOf(r) as number)),
      inProfitNow: list.filter((r) => !r.scam && r.nowX != null && r.nowX > 1).length,
      best: sorted[0] ?? null,
      worst: sorted[sorted.length - 1] ?? null,
    });
  }
  // Ranked by median peak. Callers with fewer than MIN_CALLS calls go below the
  // ranked ones, so one lucky call can't top the board.
  return out.sort(
    (a, b) =>
      Number(isRanked(b)) - Number(isRanked(a)) ||
      (b.medianPeakX ?? 0) - (a.medianPeakX ?? 0) ||
      b.calls - a.calls,
  );
}

export const MIN_CALLS = 3;
export const isRanked = (c: CallerStats) => c.calls >= MIN_CALLS;

