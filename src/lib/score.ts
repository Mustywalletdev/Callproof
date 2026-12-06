import "server-only";
import { getCandles, getPrices, getToken, findTokenBySymbol, type Candle, type TokenInfo } from "./coingecko";
import {
  fetchCallPost,
  findTokenRefs,
  isSolanaAddress,
  parseHandleFromUrl,
  parseTweetId,
  type CallPost,
} from "./tweet";
import { timed } from "./timing";

export type Scorecard = {
  post: CallPost;
  token: TokenInfo;
  matchedBy: "address" | "cashtag" | "manual";
  callSec: number;
  entryPrice: number;
  entrySource: "minute" | "hour" | "day";
  currentPrice: number | null;
  returnNow: number | null; // 0.25 = +25%
  peakPrice: number | null;
  peakReturn: number | null;
  peakAt: number | null; // unix sec
  lowPrice: number | null;
  drawdown: number | null;
  chart: { t: number; p: number }[];
  preChart: { t: number; p: number }[]; // before the call, chart only
  // Market cap view, like TG call bots: entry mc, peak mc, mc now.
  supply: number | null;
  entryMc: number | null;
  peakMc: number | null;
  nowMc: number | null;
  peakX: number | null; // peak price / entry price
  nowX: number | null; // current price / entry price
  scoredAt: number;
};

export class ScoreError extends Error {}

const UNIT = { minute: 60, hour: 3600, day: 86400 } as const;

function candleAt(candles: Candle[], sec: number, unit: number): Candle | null {
  for (const c of candles) if (c[0] <= sec && sec < c[0] + unit) return c;
  return null;
}

// Price at the minute of the call. Asks for minute, hour and day candles at
// the same time, then uses the finest one that has data.
export async function priceAt(address: string, callSec: number) {
  const tfs = ["minute", "hour", "day"] as const;
  const found = await timed("entry price (minute+hour+day)", () =>
    Promise.all(
      tfs.map(async (tf) => {
        const unit = UNIT[tf];
        try {
          const candles = await getCandles(address, tf, callSec + unit * 2, 10);
          const c = candleAt(candles, callSec, unit);
          return c && c[4] > 0 ? { price: c[4], source: tf } : null;
        } catch {
          return null;
        }
      }),
    ),
  );
  return found.find((f) => f != null) ?? null;
}

// Price path from the call to now. Uses minute candles for the first ~16
// hours (when most small caps peak), then hourly, then daily, so early
// spikes aren't smoothed away. The candle that contains the call is reduced
// to its close, so moves from before the call never count.
export async function pathSince(address: string, callSec: number, nowSec: number): Promise<Candle[]> {
  const segments: { tf: "minute" | "hour" | "day"; from: number; to: number }[] = [];
  const m = Math.min(nowSec, callSec + 990 * 60);
  segments.push({ tf: "minute", from: callSec, to: m });
  if (nowSec > m) {
    const h = Math.min(nowSec, callSec + 990 * 3600);
    segments.push({ tf: "hour", from: m, to: h });
    if (nowSec > h) segments.push({ tf: "day", from: h, to: nowSec });
  }
  const parts = await Promise.all(
    segments.map(async (seg) => {
      const unit = UNIT[seg.tf];
      const limit = Math.min(1000, Math.ceil((seg.to - seg.from) / unit) + 2);
      try {
        const candles = await getCandles(address, seg.tf, seg.to + unit, limit);
        const first = Math.floor(seg.from / unit) * unit;
        return candles.filter((c) => c[0] >= first && c[0] < seg.to);
      } catch {
        return [] as Candle[];
      }
    }),
  );
  return parts.flat().map((c) => (c[0] < callSec ? ([c[0], c[4], c[4], c[4], c[4], c[5]] as Candle) : c));
}

// Price before the call, for the greyed-out lead-in on the chart only. It
// never counts toward peak, low or multiples. Covers about 15% of the time
// since the call (at least 30 minutes) so it stays visible at any zoom.
// Cached because the past doesn't change.
const gp = globalThis as unknown as { __preCall?: Map<string, { at: number; pts: { t: number; p: number }[] }> };
const preCache = (gp.__preCall ??= new Map());
const PRE_TTL = 15 * 60 * 1000;
const PRE_POINTS = 40;

export async function preCallPath(address: string, callSec: number, nowSec: number): Promise<{ t: number; p: number }[]> {
  const span = Math.max(1800, Math.round((nowSec - callSec) * 0.15));
  const tf = span <= 990 * 60 ? "minute" : span <= 990 * 3600 ? "hour" : "day";
  const unit = UNIT[tf];
  const key = `${address}:${callSec}:${tf}`;
  const hit = preCache.get(key);
  if (hit && Date.now() - hit.at < PRE_TTL) return hit.pts;
  const limit = Math.min(1000, Math.ceil(span / unit) + 1);
  const candles = await getCandles(address, tf, callSec, limit);
  const from = callSec - span;
  // Whole candles before the call only, each as its close.
  let pts = candles
    .filter((c) => c[0] >= from && c[0] + unit <= callSec && c[4] > 0)
    .map((c) => ({ t: c[0] + unit, p: c[4] }));
  if (pts.length > PRE_POINTS) {
    const step = pts.length / PRE_POINTS;
    pts = Array.from({ length: PRE_POINTS }, (_, i) => pts[Math.floor(i * step)]);
  }
  preCache.set(key, { at: Date.now(), pts });
  return pts;
}

export async function resolveToken(
  post: CallPost,
  manual?: string,
): Promise<{ token: TokenInfo; matchedBy: Scorecard["matchedBy"] }> {
  if (manual) {
    const m = manual.trim().replace(/^\$/, "");
    const address = isSolanaAddress(m) ? m : await findTokenBySymbol(m);
    if (!address) throw new ScoreError(`Couldn't find a Solana token for "${manual}".`);
    const token = await getToken(address);
    if (!token) throw new ScoreError("CoinGecko doesn't track that token on Solana yet.");
    return { token, matchedBy: "manual" };
  }
  const refs = findTokenRefs(post.text);
  for (const ref of refs) {
    const address = ref.kind === "address" ? ref.value : await findTokenBySymbol(ref.value);
    if (!address) continue;
    const token = await getToken(address).catch(() => null);
    if (token) return { token, matchedBy: ref.kind };
  }
  throw new ScoreError(
    post.status === "missing"
      ? "This post can't be found on X (deleted, private or not a real post). You can still check it by pasting the contract address in the token box, but it can't be recorded."
      : post.text
        ? "No Solana token found in this post. Paste the contract address in the token box."
        : "Couldn't read the post text. Paste the contract address in the token box.",
  );
}

export async function scoreCall(input: { url: string; token?: string }, nowMs = Date.now()): Promise<Scorecard> {
  const id = parseTweetId(input.url);
  if (!id) throw new ScoreError("That doesn't look like an X post link.");
  const post = await fetchCallPost(id);
  post.handle ??= parseHandleFromUrl(input.url);
  if (post.postedAt > nowMs + 60_000) throw new ScoreError("That post ID is from the future.");
  const { token, matchedBy } = await timed("token lookup", () => resolveToken(post, input.token || undefined));
  return scoreWith(post, token, matchedBy, nowMs);
}

export async function scoreWith(
  post: CallPost,
  token: TokenInfo,
  matchedBy: Scorecard["matchedBy"],
  nowMs = Date.now(),
  recordedEntry?: number,
): Promise<Scorecard> {
  const callSec = Math.floor(post.postedAt / 1000);
  const nowSec = Math.floor(nowMs / 1000);
  // A recorded receipt keeps the entry price that was written onchain.
  const entry = recordedEntry
    ? { price: recordedEntry, source: "minute" as const }
    : await priceAt(token.address, callSec);
  if (!entry) {
    throw new ScoreError(
      "No trading data for this token at the time of the post yet. Very new tokens can take a few minutes to show up. Try again shortly.",
    );
  }
  const [path, live, preChart] = await Promise.all([
    timed("price path since call", () => pathSince(token.address, callSec, nowSec)).catch(() => [] as Candle[]),
    timed("live price", () => getPrices([token.address]))
      .then((q) => q[token.address] ?? null)
      .catch(() => null),
    timed("price before call", () => preCallPath(token.address, callSec, nowSec)).catch(() => [] as { t: number; p: number }[]),
  ]);
  // The live price is taken across all pools. The token record's own price can
  // be stuck on a dead launch pool after a token migrates, so it's the last resort.
  const currentPrice = live?.price ?? (path.length ? path[path.length - 1][4] : null) ?? token.priceUsd;

  let peakPrice: number | null = null;
  let peakAt: number | null = null;
  let lowPrice: number | null = null;
  for (const c of path) {
    if (peakPrice == null || c[2] > peakPrice) {
      peakPrice = c[2];
      peakAt = c[0];
    }
    if (lowPrice == null || c[3] < lowPrice) lowPrice = c[3];
  }
  if (currentPrice != null) {
    if (peakPrice == null || currentPrice > peakPrice) {
      peakPrice = currentPrice;
      peakAt = nowSec;
    }
    if (lowPrice == null || currentPrice < lowPrice) lowPrice = currentPrice;
  }

  const rel = (p: number | null) => (p == null ? null : p / entry.price - 1);
  // About 150 points spread evenly over time. Each bucket keeps its highest
  // close so the peak stays visible on the chart.
  const chart: { t: number; p: number }[] = [];
  if (path.length) {
    const t0 = callSec;
    const span = Math.max(1, nowSec - t0);
    const buckets = new Map<number, { t: number; p: number }>();
    for (const c of path) {
      const b = Math.min(149, Math.floor(((c[0] - t0) / span) * 150));
      const prev = buckets.get(b);
      const p = c[0] === peakAt ? c[2] : c[4];
      if (!prev || p > prev.p) buckets.set(b, { t: Math.max(c[0], t0), p });
    }
    chart.push({ t: t0, p: entry.price }, ...[...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v));
  }
  if (currentPrice != null) chart.push({ t: nowSec, p: currentPrice });

  const supply =
    live?.mc && live.price > 0
      ? live.mc / live.price
      : token.fdvUsd && token.priceUsd && token.priceUsd > 0
        ? token.fdvUsd / token.priceUsd
        : null;
  const mc = (p: number | null) => (p == null || supply == null ? null : p * supply);

  return {
    post,
    token,
    matchedBy,
    callSec,
    entryPrice: entry.price,
    entrySource: entry.source,
    currentPrice,
    returnNow: rel(currentPrice),
    peakPrice,
    peakReturn: rel(peakPrice),
    peakAt,
    lowPrice,
    drawdown: rel(lowPrice),
    chart,
    preChart,
    supply,
    entryMc: mc(entry.price),
    peakMc: mc(peakPrice),
    nowMc: mc(currentPrice),
    peakX: peakPrice == null ? null : peakPrice / entry.price,
    nowX: currentPrice == null ? null : currentPrice / entry.price,
    scoredAt: nowSec,
  };
}
