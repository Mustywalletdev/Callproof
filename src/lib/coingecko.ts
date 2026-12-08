import "server-only";
import { isMock, mockCandles, mockToken } from "./mock";
import { short, timed } from "./timing";

// The key stays on the server. It is never sent to the browser.
const BASE = process.env.COINGECKO_API_BASE || "https://pro-api.coingecko.com/api/v3";
const NETWORK = "solana";
const TIMEOUT_MS = 10_000;

export class CoinGeckoError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

async function cg<T>(path: string, params: Record<string, string | number | boolean> = {}): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoinGeckoError("COINGECKO_API_KEY is not set");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const headerName = BASE.includes("pro-api") ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
  return timed(`coingecko ${short(path)}`, async () => {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { accept: "application/json", [headerName]: key },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const name = (e as Error)?.name;
      if (name === "TimeoutError" || name === "AbortError") {
        throw new CoinGeckoError(`CoinGecko timed out after ${TIMEOUT_MS / 1000}s on ${path}`);
      }
      throw e;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new CoinGeckoError(`CoinGecko ${res.status} on ${path}: ${body.slice(0, 200)}`, res.status);
    }
    return (await res.json()) as T;
  });
}

export type TokenInfo = {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  coingeckoCoinId: string | null;
};

type TokenResponse = {
  data: {
    attributes: {
      address: string;
      name: string;
      symbol: string;
      image_url: string | null;
      price_usd: string | null;
      fdv_usd: string | null;
      coingecko_coin_id: string | null;
    };
  };
};

const num = (s: string | null | undefined) => (s == null || s === "" ? null : Number(s));

export async function getToken(address: string): Promise<TokenInfo | null> {
  if (isMock()) return mockToken(address);
  try {
    const r = await cg<TokenResponse>(`/onchain/networks/${NETWORK}/tokens/${address}`, {
      include_inactive_source: true,
    });
    const a = r.data.attributes;
    return {
      address: a.address,
      name: a.name,
      symbol: a.symbol,
      imageUrl: a.image_url && !a.image_url.includes("missing") ? a.image_url : null,
      priceUsd: num(a.price_usd),
      fdvUsd: num(a.fdv_usd),
      coingeckoCoinId: a.coingecko_coin_id,
    };
  } catch (e) {
    if (e instanceof CoinGeckoError && e.status === 404) return null;
    throw e;
  }
}

type SearchResponse = {
  data: {
    attributes: { reserve_in_usd: string | null };
    relationships: { base_token: { data: { id: string } } };
  }[];
  included?: { id: string; type: string; attributes: { address: string; symbol: string } }[];
};

// Cashtag fallback: pick the most liquid Solana pool whose base token has this ticker.
export async function findTokenBySymbol(symbol: string): Promise<string | null> {
  if (isMock()) return mockToken(symbol)?.address ?? null;
  const r = await cg<SearchResponse>(`/onchain/search/pools`, {
    query: symbol,
    network: NETWORK,
    include: "base_token",
  });
  const tokens = new Map((r.included ?? []).filter((x) => x.type === "token").map((t) => [t.id, t.attributes]));
  let best: { address: string; reserve: number } | null = null;
  for (const p of r.data) {
    const t = tokens.get(p.relationships.base_token.data.id);
    if (!t || t.symbol.toUpperCase() !== symbol.toUpperCase()) continue;
    const reserve = num(p.attributes.reserve_in_usd) ?? 0;
    if (!best || reserve > best.reserve) best = { address: t.address, reserve };
  }
  return best?.address ?? null;
}

// [timestamp seconds, open, high, low, close, volume]
export type Candle = [number, number, number, number, number, number];
type Timeframe = "minute" | "hour" | "day";

type OhlcvResponse = { data: { attributes: { ohlcv_list: Candle[] } } };

type PoolInfo = { address: string; createdSec: number; reserve: number };
type PoolsResponse = {
  data: { attributes: { address: string; pool_created_at: string | null; reserve_in_usd: string | null } }[];
};

// A token's pools, cached for 30 minutes. Keeps the 2 most liquid pools plus
// the oldest one, which is the launch pool for tokens that migrated from a
// launchpad to a DEX (its liquidity is 0 after the move, but it holds the
// early price history).
const g = globalThis as unknown as { __pools?: Map<string, { at: number; pools: PoolInfo[] }> };
const poolCache = (g.__pools ??= new Map());
const POOL_TTL = 30 * 60 * 1000;
const MAX_POOLS = 3;

// Parallel lookups for the same token share one pools request.
const poolsInFlight = new Map<string, Promise<PoolInfo[]>>();

export async function getPools(address: string): Promise<PoolInfo[]> {
  const hit = poolCache.get(address);
  if (hit && Date.now() - hit.at < POOL_TTL) return hit.pools;
  const pending = poolsInFlight.get(address);
  if (pending) return pending;
  const p = fetchPools(address).finally(() => poolsInFlight.delete(address));
  poolsInFlight.set(address, p);
  return p;
}

async function fetchPools(address: string): Promise<PoolInfo[]> {
  const r = await cg<PoolsResponse>(`/onchain/networks/${NETWORK}/tokens/${address}/pools`, {
    include_inactive_source: true,
  });
  const all = r.data.map((p) => ({
    address: p.attributes.address,
    createdSec: p.attributes.pool_created_at ? Math.floor(Date.parse(p.attributes.pool_created_at) / 1000) : 0,
    reserve: num(p.attributes.reserve_in_usd) ?? 0,
  }));
  const byReserve = [...all].sort((a, b) => b.reserve - a.reserve);
  const pools = byReserve.slice(0, MAX_POOLS - 1);
  const oldest = [...all].sort((a, b) => a.createdSec - b.createdSec)[0];
  if (oldest && !pools.includes(oldest)) pools.push(oldest);
  else if (byReserve[MAX_POOLS - 1]) pools.push(byReserve[MAX_POOLS - 1]);
  poolCache.set(address, { at: Date.now(), pools });
  return pools;
}

const ohlcvParams = (beforeSec: number, limit: number) => ({
  aggregate: 1,
  before_timestamp: beforeSec,
  limit,
  currency: "usd",
  include_empty_intervals: true,
  include_inactive_source: true,
});

// API returns newest first. Sort oldest first.
const oldestFirst = (r: OhlcvResponse) => [...r.data.attributes.ohlcv_list].sort((a, b) => a[0] - b[0]);

// Joins candles from several pools. For each interval it takes the pool with
// the most volume, so a token that moves pools is followed to wherever it
// trades, and a thin side pool can't set the price. Intervals with no trades
// anywhere keep the pool used last.
export function mergeByVolume(lists: Candle[][]): Candle[] {
  const byTime = new Map<number, (Candle | undefined)[]>();
  lists.forEach((list, i) => {
    for (const c of list) {
      const row = byTime.get(c[0]) ?? new Array(lists.length);
      row[i] = c;
      byTime.set(c[0], row);
    }
  });
  const out: Candle[] = [];
  let last = -1;
  for (const t of [...byTime.keys()].sort((a, b) => a - b)) {
    const row = byTime.get(t)!;
    let pick = -1;
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c && c[5] > 0 && (pick < 0 || c[5] > row[pick]![5])) pick = i;
    }
    if (pick < 0) pick = last >= 0 && row[last] ? last : row.findIndex(Boolean);
    out.push(row[pick]!);
    last = pick;
  }
  return out;
}

export async function getCandles(
  address: string,
  timeframe: Timeframe,
  beforeSec: number,
  limit: number,
): Promise<Candle[]> {
  if (isMock()) return mockCandles(address, timeframe, beforeSec, limit);
  // CoinGecko's token-level history follows a single pool. That misses the
  // move when a token migrates from a launchpad pool to a DEX pool.
  const pools = (await getPools(address).catch(() => [] as PoolInfo[])).filter((p) => p.createdSec < beforeSec);
  if (pools.length <= 1) {
    return oldestFirst(
      await cg<OhlcvResponse>(`/onchain/networks/${NETWORK}/tokens/${address}/ohlcv/${timeframe}`, ohlcvParams(beforeSec, limit)),
    );
  }
  const lists = await Promise.all(
    pools.map((p) =>
      cg<OhlcvResponse>(`/onchain/networks/${NETWORK}/pools/${p.address}/ohlcv/${timeframe}`, {
        ...ohlcvParams(beforeSec, limit),
        token: address,
      })
        .then(oldestFirst)
        .catch(() => [] as Candle[]),
    ),
  );
  if (lists.every((l) => l.length === 0)) throw new CoinGeckoError(`No ${timeframe} candles for ${address}`);
  return mergeByVolume(lists);
}

export type PriceQuote = { price: number; mc: number | null };

// Live price and market cap (falls back to FDV) for up to 100 tokens per call.
export async function getPrices(addresses: string[]): Promise<Record<string, PriceQuote>> {
  const out: Record<string, PriceQuote> = {};
  const unique = [...new Set(addresses)];
  if (isMock()) {
    for (const a of unique) {
      const t = mockToken(a);
      if (t?.priceUsd != null) out[a] = { price: t.priceUsd, mc: t.fdvUsd };
    }
    return out;
  }
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const r = await cg<{
      data: { attributes: { token_prices: Record<string, string | null>; market_cap_usd?: Record<string, string | null> } };
    }>(`/onchain/simple/networks/${NETWORK}/token_price/${chunk.join(",")}`, {
      include_market_cap: true,
      mcap_fdv_fallback: true,
      include_inactive_source: true,
    });
    const caps = r.data.attributes.market_cap_usd ?? {};
    for (const [a, p] of Object.entries(r.data.attributes.token_prices)) {
      const n = num(p);
      if (n != null) out[a] = { price: n, mc: num(caps[a]) };
    }
  }
  // mcap_fdv_fallback still leaves some small tokens empty (about 1 in 10 in a
  // Dec 2026 check), while the token endpoint has their FDV. Fill those in.
  const noCap = Object.keys(out).filter((a) => out[a].mc == null);
  if (noCap.length) {
    const supply = await getSupplies(noCap).catch(() => ({}) as Record<string, number>);
    for (const a of noCap) if (supply[a] != null) out[a].mc = out[a].price * supply[a];
  }
  return out;
}

// Token supply implied by FDV / price, cached for 30 minutes (it rarely changes).
const gs = globalThis as unknown as { __supply?: Map<string, { at: number; supply: number }> };
const supplyCache = (gs.__supply ??= new Map());
const SUPPLY_TTL = 30 * 60 * 1000;

type MultiResponse = { data: { attributes: { address: string; price_usd: string | null; fdv_usd: string | null } }[] };

async function getSupplies(addresses: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const todo: string[] = [];
  for (const a of addresses) {
    const hit = supplyCache.get(a);
    if (hit && Date.now() - hit.at < SUPPLY_TTL) out[a] = hit.supply;
    else todo.push(a);
  }
  for (let i = 0; i < todo.length; i += 30) {
    const r = await cg<MultiResponse>(`/onchain/networks/${NETWORK}/tokens/multi/${todo.slice(i, i + 30).join(",")}`);
    for (const t of r.data) {
      const price = num(t.attributes.price_usd);
      const fdv = num(t.attributes.fdv_usd);
      if (price && fdv) {
        out[t.attributes.address] = fdv / price;
        supplyCache.set(t.attributes.address, { at: Date.now(), supply: fdv / price });
      }
    }
  }
  return out;
}

// Total liquidity across a token's pools, in USD, cached for 10 minutes.
// A pool drained to almost nothing (a rug pull) leaves a last price that
// can't be traded, so callers of such tokens are flagged instead of scored.
const gl = globalThis as unknown as { __liquidity?: Map<string, { at: number; usd: number }> };
const liquidityCache = (gl.__liquidity ??= new Map());
const LIQUIDITY_TTL = 10 * 60 * 1000;

type ReserveResponse = { data: { attributes: { address: string; total_reserve_in_usd: string | null } }[] };

export async function getLiquidity(addresses: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (isMock()) return out;
  const todo: string[] = [];
  for (const a of new Set(addresses)) {
    const hit = liquidityCache.get(a);
    if (hit && Date.now() - hit.at < LIQUIDITY_TTL) out[a] = hit.usd;
    else todo.push(a);
  }
  for (let i = 0; i < todo.length; i += 30) {
    const r = await cg<ReserveResponse>(`/onchain/networks/${NETWORK}/tokens/multi/${todo.slice(i, i + 30).join(",")}`);
    for (const t of r.data) {
      const usd = num(t.attributes.total_reserve_in_usd);
      if (usd == null) continue;
      out[t.attributes.address] = usd;
      liquidityCache.set(t.attributes.address, { at: Date.now(), usd });
    }
  }
  return out;
}
