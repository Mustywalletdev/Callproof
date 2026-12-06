import { connection } from "next/server";
import { liveReceipt } from "@/lib/ledger";
import { explorerTx } from "@/lib/solana";
import { errorResponse } from "@/lib/http";

// ?from=this measures a repeat post from itself instead of the caller's first post.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const { id } = await ctx.params;
    const from = new URL(req.url).searchParams.get("from") === "this" ? "this" : "first";
    const r = await liveReceipt(id, from);
    if (!r) return Response.json({ error: "No receipt for this post yet." }, { status: 404 });
    return Response.json({ ...r, explorer: explorerTx(r.shown.sig) });
  } catch (e) {
    return errorResponse(e);
  }
}
