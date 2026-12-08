import "server-only";
import { getLiquidity, getPrices, getToken } from "./coingecko";
import { pathSince, scoreWith, type Scorecard } from "./score";
import { readLedger, type LedgerEntry } from "./solana";
import { postStatus } from "./tweet";
export { callerStats, type CallerStats } from "./stats";

export type LiveReceipt = LedgerEntry & {
  reposts: { id: string; ts: number }[]; // later posts by the same caller on the same token
  priceNow: number | null;
  nowX: number | null; // price now / price at call
  entryMc: number | null;
  nowMc: number | null;
  peakX: number | null; // highest price after the call / price at call
  liquidity: number | null; // USD across the token's pools, now
  scam: boolean; // liquidity pulled: the price can't be traded, counted as a miss
};

// Below this much liquidity a token's price is a leftover from a drained pool
// (a rug pull), not something anyone could sell at. Dead tokens that were
// never rugged keep a few hundred dollars or more in their pools.
export const SCAM_LIQUIDITY_USD = 100;
export const isScam = (liquidity: number | null | undefined) => liquidity != null && liquidity < SCAM_LIQUIDITY_USD;

// Peak since the call needs price history for each receipt, so it is cached
// for a few minutes. A peak can only go up, so a cached value is never wrong,
// only a little behind.
const g = globalThis as unknown as { __peaks?: Map<string, { peak: number; at: number }> };
const peaks = (g.__peaks ??= new Map());
const PEAK_TTL = 10 * 60 * 1000;

async function peakPrice(e: LedgerEntry, priceNow: number | null): Promise<number | null> {
  const hit = peaks.get(e.id);
  let peak = hit?.peak ?? null;
  if (!hit || Date.now() - hit.at > PEAK_TTL) {
    const path = await pathSince(e.m, e.ts, Math.floor(Date.now() / 1000)).catch(() => []);
    for (const c of path) if (peak == null || c[2] > peak) peak = c[2];
    if (peak != null) peaks.set(e.id, { peak, at: Date.now() });
  }
  if (priceNow != null && (peak == null || priceNow > peak)) peak = priceNow;
  return peak;
}

async function mapLimit<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

// Repeat posts: the same account posting the same token more than once. All
// posts stay recorded onchain, but only the earliest one counts as the call.
// Posts with no known handle are never grouped.
export type PostRef = { id: string; ts: number };
const groupKey = (e: LedgerEntry) => (e.h ? `${e.h.toLowerCase()}|${e.m}` : `post|${e.id}`);

export function groupPosts(entries: LedgerEntry[]): Map<string, LedgerEntry[]> {
  const groups = new Map<string, LedgerEntry[]>();
  for (const e of entries) groups.set(groupKey(e), [...(groups.get(groupKey(e)) ?? []), e]);
  for (const g of groups.values()) g.sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
  return groups;
}

// One entry per call: the first post of each caller and token.
export function firstPosts(entries: LedgerEntry[]): (LedgerEntry & { reposts: PostRef[] })[] {
  const groups = groupPosts(entries);
  return entries.flatMap((e) => {
    const g = groups.get(groupKey(e))!;
    if (g[0].id !== e.id) return [];
    return [{ ...e, reposts: g.slice(1).map((x) => ({ id: x.id, ts: x.ts })) }];
  });
}

export async function liveLedger(): Promise<LiveReceipt[]> {
  // Newest call first, by when it was posted on X (not when it was recorded,
  // since old calls can be recorded late).
  const entries = firstPosts(await readLedger()).sort((a, b) => b.ts - a.ts || b.id.localeCompare(a.id));
  const mints = entries.map((e) => e.m);
  const [prices, liquidity] = entries.length
    ? await Promise.all([getPrices(mints), getLiquidity(mints).catch(() => ({}) as Record<string, number>)])
    : [{}, {}];
  return mapLimit(entries, 4, async (e) => {
    const q = prices[e.m];
    const priceNow = q?.price ?? null;
    const peak = await peakPrice(e, priceNow);
    const supply = q?.mc && q.price ? q.mc / q.price : null;
    return {
      ...e,
      priceNow,
      entryMc: supply == null ? null : supply * e.p,
      nowMc: q?.mc ?? null,
      nowX: priceNow == null ? null : priceNow / e.p,
      peakX: peak == null ? null : Math.max(1, peak / e.p),
      liquidity: liquidity[e.m] ?? null,
      scam: isScam(liquidity[e.m]),
    };
  });
}

export type LiveReceiptView = {
  entry: LedgerEntry; // the post this page is for
  shown: LedgerEntry; // the post the numbers are measured from
  card: Scorecard;
  posts: PostRef[]; // every post by this caller on this token, earliest first
  scam: boolean;
};

// A call page. A later post by the same caller on the same token is measured
// from their first post by default (that's what counts), or from itself with
// from = "this".
export async function liveReceipt(id: string, from: "first" | "this" = "first"): Promise<LiveReceiptView | null> {
  const entries = await readLedger();
  const entry = entries.find((e) => e.id === id);
  if (!entry) return null;
  const group = groupPosts(entries).get(groupKey(entry))!;
  const shown = from === "this" ? entry : group[0];
  const token = (await getToken(shown.m)) ?? {
    address: shown.m,
    name: shown.s,
    symbol: shown.s,
    imageUrl: null,
    priceUsd: null,
    fdvUsd: null,
    coingeckoCoinId: null,
  };
  const [card, shownStatus, liquidity] = await Promise.all([
    scoreWith(
      { id: shown.id, postedAt: shown.ts * 1000, handle: shown.h, name: shown.h, avatar: null, text: null, status: "found" },
      token,
      "address",
      Date.now(),
      shown.p,
    ),
    // Recorded posts stay on the ledger even if the caller deletes them later.
    postStatus(shown.id),
    getLiquidity([shown.m]).catch(() => ({}) as Record<string, number>),
  ]);
  card.post.status = shownStatus;
  if (card.peakPrice != null) peaks.set(shown.id, { peak: card.peakPrice, at: Date.now() });
  return { entry, shown, card, posts: group.map((x) => ({ id: x.id, ts: x.ts })), scam: isScam(liquidity[shown.m]) };
}
