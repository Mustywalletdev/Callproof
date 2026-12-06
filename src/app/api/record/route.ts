import { scoreCall } from "@/lib/score";
import { recordCard } from "@/lib/record";
import { readLedger } from "@/lib/solana";
import { errorResponse } from "@/lib/http";
import { timed } from "@/lib/timing";

// Records a call the user confirmed (token matched by ticker or entered by hand).
// Scores on the server again: numbers from the browser are never trusted.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string; token?: string };
    const ledgerP = readLedger(true).catch(() => undefined);
    const card = await timed("TOTAL score", () => scoreCall({ url: body.url ?? "", token: body.token }));
    return Response.json(await recordCard(card, req, await ledgerP));
  } catch (e) {
    return errorResponse(e);
  }
}
