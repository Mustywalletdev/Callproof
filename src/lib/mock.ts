// Demo mode (CALLPROOF_MOCK=1): fake posts, prices and a local ledger,
// so the app runs end to end before the CoinGecko key and wallet are set up.
import type { Candle, TokenInfo } from "./coingecko";

export const isMock = () => process.env.CALLPROOF_MOCK === "1";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const TOKENS: TokenInfo[] = [
  { address: "MoCKbonkk1111111111111111111111111111111111", name: "Mock Bonk", symbol: "MBONK", imageUrl: null, priceUsd: null, fdvUsd: 2_400_000, coingeckoCoinId: null },
  { address: "MoCKwif11111111111111111111111111111111111", name: "Mock Hat", symbol: "MHAT", imageUrl: null, priceUsd: null, fdvUsd: 820_000, coingeckoCoinId: null },
  { address: "MoCKpump1111111111111111111111111111111pump", name: "Mock Pump", symbol: "MPUMP", imageUrl: null, priceUsd: null, fdvUsd: 95_000, coingeckoCoinId: null },
];
// Scripted demo token: called at $2K mc, ran to $1M, dumped to $7K.
const CASE = { address: "MoCKcase111111111111111111111111111111pump", name: "Mock Case", symbol: "MCASE", imageUrl: null, priceUsd: null, fdvUsd: null, coingeckoCoinId: null };
export const CASE_LAUNCH = 1764000000;
function casePrice(t: number): number {
  const top = CASE_LAUNCH + 3 * 3600;
  if (t < CASE_LAUNCH + 600) return 2e-6;
  if (t < top) return 2e-6 + ((t - CASE_LAUNCH - 600) / (top - CASE_LAUNCH - 600)) * (1e-3 - 2e-6);
  return 7e-6 + (1e-3 - 7e-6) * Math.exp(-(t - top) / 86400);
}

const HANDLES = ["solcaller", "degen_dave", "alphaqueen", "moonmath"];

export function mockTweet(id: string) {
  const h = hash(id);
  const token = TOKENS[Math.floor(h * TOKENS.length)];
  const handle = HANDLES[Math.floor(hash(id + "u") * HANDLES.length)];
  return {
    handle,
    name: handle,
    avatar: null,
    text: `this one is going higher. $${token.symbol}\n\nca: ${token.address}`,
  };
}

// Demo mode: post IDs ending in 404 act like deleted posts.
export const mockPostMissing = (id: string) => id.endsWith("404");

export function mockToken(ref: string): TokenInfo | null {
  if (ref === CASE.address || ref.toUpperCase() === CASE.symbol) {
    const p = mockPrice(CASE.address);
    return { ...CASE, priceUsd: p, fdvUsd: p * 1e9 };
  }
  const t = TOKENS.find((x) => x.address === ref || x.symbol === ref.toUpperCase());
  if (!t) return null;
  const p = mockPrice(t.address);
  return { ...t, priceUsd: p, fdvUsd: p * 1e9 };
}

function priceAtSec(address: string, sec: number): number {
  if (address === CASE.address) return casePrice(sec);
  const seed = hash(address) * 1000;
  const base = 0.0001 + hash(address + "b") * 0.01;
  const w = 1 + 0.55 * Math.sin(sec / 86400 + seed) + 0.25 * Math.sin(sec / 7200 + seed * 3) + 0.08 * Math.sin(sec / 300 + seed * 7);
  return base * Math.max(0.05, w);
}

export function mockPrice(address: string): number {
  return priceAtSec(address, Math.floor(Date.now() / 1000));
}

export function mockCandles(address: string, tf: "minute" | "hour" | "day", beforeSec: number, limit: number): Candle[] {
  const unit = tf === "minute" ? 60 : tf === "hour" ? 3600 : 86400;
  const end = Math.floor(beforeSec / unit) * unit;
  const out: Candle[] = [];
  for (let i = limit; i >= 1; i--) {
    const t = end - i * unit;
    const o = priceAtSec(address, t);
    const c = priceAtSec(address, t + unit - 1);
    const mid = priceAtSec(address, t + unit / 2);
    out.push([t, o, Math.max(o, c, mid) * 1.01, Math.min(o, c, mid) * 0.99, c, 1000]);
  }
  return out; // oldest first, same as getCandles returns
}
