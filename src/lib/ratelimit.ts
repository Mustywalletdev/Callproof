import "server-only";
import { timingSafeEqual } from "node:crypto";
import { ScoreError } from "./score";

// Limits new onchain records per IP so nobody can drain the ledger wallet.
// Kept in memory: on Vercel each server instance has its own count, so this
// is a speed bump against spam, not a hard guarantee.
const LIMIT = Number(process.env.CALLPROOF_RECORD_LIMIT || 20);
const WINDOW_MS = 60 * 60 * 1000;

const g = globalThis as unknown as { __recordHits?: Map<string, number[]> };
const hits = (g.__recordHits ??= new Map());

export class RateLimitError extends ScoreError {
  constructor(public retryAfterSec: number) {
    const mins = Math.max(1, Math.ceil(retryAfterSec / 60));
    super(`Recording limit reached (${LIMIT} new calls per hour). Try again in about ${mins} minute${mins === 1 ? "" : "s"}.`);
  }
}

export function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "local";
}

// The admin key (CALLPROOF_ADMIN_KEY) skips the limit, for seeding calls in bulk.
export function isAdmin(req: Request): boolean {
  const want = process.env.CALLPROOF_ADMIN_KEY;
  const got = req.headers.get("x-callproof-admin");
  if (!want || !got) return false;
  const a = Buffer.from(want);
  const b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

function recent(ip: string, now: number): number[] {
  const list = (hits.get(ip) ?? []).filter((t: number) => now - t < WINDOW_MS);
  hits.set(ip, list);
  return list;
}

// Throws RateLimitError when this IP has used up its hourly records.
export function checkRecordLimit(req: Request) {
  if (isAdmin(req)) return;
  const now = Date.now();
  const list = recent(clientIp(req), now);
  if (list.length >= LIMIT) throw new RateLimitError(Math.ceil((list[0] + WINDOW_MS - now) / 1000));
}

// Counts one successful new record.
export function noteRecord(req: Request) {
  if (isAdmin(req)) return;
  const now = Date.now();
  recent(clientIp(req), now).push(now);
}
