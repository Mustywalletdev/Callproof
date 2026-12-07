import "server-only";
import { ScoreError, type Scorecard } from "./score";
import { explorerTx, readLedger, writeReceipt } from "./solana";
import { checkRecordLimit, noteRecord } from "./ratelimit";
import { timed } from "./timing";

export type RecordResult = { id: string; sig: string; explorer: string; existing: boolean };

// A post must only ever be written once. Three guards, in order:
// 1. inFlight: one write per post ID at a time. A second request for the same
//    post waits for the first one and gets its result.
// 2. recent: posts this server wrote in the last 15 minutes. Covers the gap
//    between a write and the RPC listing it, and a send whose confirmation
//    timed out but may still land.
// 3. A fresh ledger read (confirmed commitment) right before writing. If that
//    read fails, nothing is written.
// The first two live in this server's memory, so they cover one instance.
// Requests that land on different instances at the same moment rely on guard 3.
const g = globalThis as unknown as {
  __recording?: Map<string, Promise<RecordResult>>;
  __recent?: Map<string, { sig: string; at: number }>;
};
const inFlight = (g.__recording ??= new Map());
const recent = (g.__recent ??= new Map());
const RECENT_MS = 15 * 60 * 1000;

function recentSig(id: string): string | null {
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > RECENT_MS) recent.delete(k);
  return recent.get(id)?.sig ?? null;
}

const existingResult = (id: string, sig: string): RecordResult => ({ id, sig, explorer: explorerTx(sig), existing: true });

// Writes a scored call to Solana, unless it is already recorded.
// Already-recorded calls never count against the rate limit.
export async function recordCard(card: Scorecard, req: Request): Promise<RecordResult> {
  // Only posts X returned can be recorded. Otherwise anyone could write a
  // made-up post ID under any caller's name. The handle comes from X, not the link.
  if (card.post.status !== "found") {
    throw new ScoreError(
      card.post.status === "missing"
        ? "This post can't be found on X (deleted, private or not a real post), so it can't be recorded."
        : "Couldn't reach X to confirm this post exists, so it wasn't recorded. Try again in a minute.",
    );
  }
  const id = card.post.id;

  const pending = inFlight.get(id);
  if (pending) return { ...(await pending), existing: true };

  const p = (async () => {
    const known = recentSig(id);
    if (known) return existingResult(id, known);
    // Re-check the ledger right before writing. A failed read throws, so
    // nothing is written when we can't tell whether the post is already there.
    const onchain = (await readLedger(true)).find((e) => e.id === id);
    if (onchain) {
      recent.set(id, { sig: onchain.sig, at: Date.now() });
      return existingResult(id, onchain.sig);
    }
    checkRecordLimit(req);
    const sig = await timed("TOTAL solana record", () =>
      writeReceipt({
        id,
        h: card.post.handle,
        m: card.token.address,
        s: card.token.symbol,
        p: card.entryPrice,
        ts: card.callSec,
      }),
    );
    recent.set(id, { sig, at: Date.now() });
    noteRecord(req);
    return { id, sig, explorer: explorerTx(sig), existing: false };
  })().finally(() => inFlight.delete(id));
  inFlight.set(id, p);
  return p;
}
