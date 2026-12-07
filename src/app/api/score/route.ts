import { scoreCall } from "@/lib/score";
import { errorResponse } from "@/lib/http";
import { readLedger } from "@/lib/solana";
import { recordCard } from "@/lib/record";
import { RateLimitError } from "@/lib/ratelimit";
import { timed } from "@/lib/timing";

// Scores a call. When the token came from a contract address in the post, the
// call is recorded on Solana in the same request. Ticker and hand-entered
// matches are only previewed: the user confirms the token with /api/record.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string; token?: string };
    // The ledger read (a Solana RPC call) runs alongside the scoring, to show
    // whether the post is already recorded. recordCard re-reads the ledger
    // right before it writes, so this early read never decides a write.
    const ledgerP = readLedger(true).catch(() => null);
    const card = await timed("TOTAL score", () => scoreCall({ url: body.url ?? "", token: body.token }));
    const ledger = await ledgerP;
    const existing = ledger?.find((e) => e.id === card.post.id);
    if (existing) return Response.json({ card, recorded: existing.sig, autoRecorded: false });
    if (card.matchedBy !== "address") return Response.json({ card, recorded: null, autoRecorded: false });
    try {
      const r = await recordCard(card, req);
      return Response.json({ card, recorded: r.sig, autoRecorded: !r.existing });
    } catch (e) {
      // The check itself worked. Show it, and say why it wasn't recorded.
      const recordError = e instanceof RateLimitError ? e.message : "Couldn't write to Solana. Try recording again.";
      if (!(e instanceof RateLimitError)) console.error(e);
      return Response.json({ card, recorded: null, autoRecorded: false, recordError, rateLimited: e instanceof RateLimitError });
    }
  } catch (e) {
    return errorResponse(e);
  }
}
