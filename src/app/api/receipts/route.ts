import { connection } from "next/server";
import { callerStats, liveLedger } from "@/lib/ledger";
import { CLUSTER, explorerAddress, ledgerAddress, readVerified } from "@/lib/solana";
import { errorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    const receipts = await liveLedger();
    const addr = await ledgerAddress();
    const verified = (await readVerified()).map((v) => v.h.toLowerCase());
    return Response.json({
      receipts,
      leaderboard: callerStats(receipts),
      verified,
      ledger: { address: addr, cluster: CLUSTER, explorer: explorerAddress(addr) },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
