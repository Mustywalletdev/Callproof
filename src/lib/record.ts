import "server-only";
import { ScoreError, type Scorecard } from "./score";
import { explorerTx, readLedger, writeReceipt, type LedgerEntry } from "./solana";
import { checkRecordLimit, noteRecord } from "./ratelimit";
import { timed } from "./timing";

export type RecordResult = { id: string; sig: string; explorer: string; existing: boolean };

// Posts being written right now, so two requests for the same post can't
// both write a receipt.
const g = globalThis as unknown as { __recording?: Map<string, Promise<RecordResult>> };
const inFlight = (g.__recording ??= new Map());

// Writes a scored call to Solana, unless it is already recorded.
// Already-recorded calls never count against the rate limit.
// Pass `ledger` when a fresh read (readLedger(true)) was already made for this request.
export async function recordCard(card: Scorecard, req: Request, ledger?: LedgerEntry[]): Promise<RecordResult> {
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
    const existing = (ledger ?? (await readLedger(true))).find((e) => e.id === id);
    if (existing) return { id, sig: existing.sig, explorer: explorerTx(existing.sig), existing: true };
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
    noteRecord(req);
    return { id, sig, explorer: explorerTx(sig), existing: false };
  })().finally(() => inFlight.delete(id));
  inFlight.set(id, p);
  return p;
}
