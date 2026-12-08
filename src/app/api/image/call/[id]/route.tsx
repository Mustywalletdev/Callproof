import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { liveReceipt } from "@/lib/ledger";
import { fmtTime, fmtUsdShort, fmtX } from "@/lib/format";
import { C, chartPath, colorX, Footer, Metric } from "@/lib/og";

// Shareable PNG for one call.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  const r = await liveReceipt(id).catch(() => null);
  if (!r) return new Response("Not found", { status: 404 });
  const { card } = r;
  const chart = chartPath(card.chart, card.entryPrice, 1080, 200);
  const mc = card.entryMc != null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, color: C.text, padding: 60, gap: 34 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", fontSize: 52, fontWeight: 700 }}>${card.token.symbol}</div>
            <div style={{ display: "flex", fontSize: 22, color: C.muted }}>
              called by @{card.post.handle ?? "unknown"} · {fmtTime(card.callSec)}
            </div>
          </div>
          <div style={{ display: "flex", gap: 56 }}>
            {r.scam ? (
              <Metric label="Liquidity pulled" value="⚠ SCAM" color="#fbbf24" size={64} />
            ) : (
              <>
                <Metric label="Peak since call" value={fmtX(card.peakX)} color={colorX(card.peakX)} size={64} />
                <Metric label="Now" value={fmtX(card.nowX)} color={colorX(card.nowX)} size={64} />
              </>
            )}
          </div>
        </div>
        <div style={{ display: "flex", gap: 70, borderTop: `1px solid ${C.line}`, paddingTop: 28 }}>
          <Metric label={mc ? "Called at" : "Price at call"} value={mc ? fmtUsdShort(card.entryMc) : String(card.entryPrice)} />
          <Metric label={mc ? "Peak mc" : "Peak price"} value={mc ? fmtUsdShort(card.peakMc) : String(card.peakPrice)} />
          <Metric label={mc ? "Mc now" : "Price now"} value={mc ? fmtUsdShort(card.nowMc) : String(card.currentPrice)} />
        </div>
        <div style={{ display: "flex", flex: 1 }}>
          {chart && (
            <svg width="1080" height="200" viewBox="0 0 1080 200">
              <line x1="0" x2="1080" y1={chart.entryY} y2={chart.entryY} stroke={C.line} strokeWidth="2" strokeDasharray="6 6" />
              <path d={chart.d} fill="none" stroke={chart.up ? C.up : C.down} strokeWidth="4" />
            </svg>
          )}
        </div>
        <Footer left={`Verified on Solana · ${r.entry.sig.slice(0, 16)}…`} />
      </div>
    ),
    { width: 1200, height: 675 },
  );
}
