import { checkVerification, VerifyError } from "@/lib/verify";
import { explorerTx } from "@/lib/solana";

export async function POST(req: Request) {
  try {
    const { handle, url } = (await req.json()) as { handle?: string; url?: string };
    const r = await checkVerification(handle ?? "", url ?? "");
    return Response.json({ ...r, explorer: explorerTx(r.sig) });
  } catch (e) {
    const status = e instanceof VerifyError ? 422 : 500;
    if (status === 500) console.error(e);
    return Response.json({ error: e instanceof Error ? e.message : "Something went wrong" }, { status });
  }
}
