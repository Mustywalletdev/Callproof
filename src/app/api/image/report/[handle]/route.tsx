import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { liveLedger } from "@/lib/ledger";
import { callerStats, inPeriod, PERIODS, type Period } from "@/lib/stats";
import { fmtPrice, fmtUsdShort, fmtX } from "@/lib/format";
import { C, colorX, Footer, Metric } from "@/lib/og";

// Shareable PNG report of a caller's calls for 24h, 7d, 30d or all time.
export async function GET(req: Request, ctx: { params: Promise<{ handle: string }> }) {
  await connection();
  const { handle } = await ctx.params;
  const url = new URL(req.url);
  const period = (PERIODS.some((p) => p.id === url.searchParams.get("period")) ? url.searchParams.get("period") : "all") as Period;
  const label = { "24h": "Last 24 hours", "7d": "Last 7 days", "30d": "Last 30 days", all: "All time" }[period];

  const all = (await liveLedger()).filter((r) => (r.h || "").toLowerCase() === decodeURIComponent(handle).toLowerCase());
  // Scam calls (liquidity pulled) sort last: their multiples aren't real.
  const rank = (r: (typeof all)[number]) => (r.scam ? -1 : (r.peakX ?? 0));
  const calls = inPeriod(all, period).sort((a, b) => rank(b) - rank(a));
  const s = callerStats(calls)[0];
  const name = all[0]?.h ?? decodeURIComponent(handle);
  const rows = calls.slice(0, 6);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, color: C.text, padding: 56, gap: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", fontSize: 22, color: C.muted }}>Call report · {label}</div>
            <div style={{ display: "flex", fontSize: 50, fontWeight: 700 }}>@{name}</div>
          </div>
          <div style={{ display: "flex", gap: 48 }}>
            <Metric label="Calls" value={String(s?.calls ?? 0)} />
            <Metric label="Hit rate" value={s ? `${Math.round(s.hitRate * 100)}%` : "n/a"} />
            <Metric label="Median peak" value={fmtX(s?.medianPeakX)} color={colorX(s?.medianPeakX)} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, borderTop: `1px solid ${C.line}` }}>
          <div style={{ display: "flex", fontSize: 18, color: C.dim, padding: "14px 0" }}>
            <div style={{ display: "flex", width: 380 }}>Token</div>
            <div style={{ display: "flex", width: 240, justifyContent: "flex-end" }}>Called at</div>
            <div style={{ display: "flex", width: 220, justifyContent: "flex-end" }}>Peak</div>
            <div style={{ display: "flex", width: 240, justifyContent: "flex-end" }}>Now</div>
          </div>
          {rows.length === 0 && <div style={{ display: "flex", fontSize: 24, color: C.muted, paddingTop: 20 }}>No calls in this period.</div>}
          {rows.map((r) => (
            <div key={r.id} style={{ display: "flex", fontSize: 28, padding: "10px 0", borderTop: `1px solid ${C.line}` }}>
              <div style={{ display: "flex", width: 380, fontWeight: 700 }}>${r.s}</div>
              <div style={{ display: "flex", width: 240, justifyContent: "flex-end", color: C.muted }}>{r.entryMc != null ? fmtUsdShort(r.entryMc) : fmtPrice(r.p)}</div>
              {r.scam ? (
                <div style={{ display: "flex", width: 460, justifyContent: "flex-end", color: "#fbbf24", fontWeight: 700 }}>⚠ SCAM · liquidity pulled</div>
              ) : (
                <>
                  <div style={{ display: "flex", width: 220, justifyContent: "flex-end", color: colorX(r.peakX), fontWeight: 700 }}>{fmtX(r.peakX)}</div>
                  <div style={{ display: "flex", width: 240, justifyContent: "flex-end", color: colorX(r.nowX) }}>{fmtX(r.nowX)}</div>
                </>
              )}
            </div>
          ))}
        </div>
        <Footer
          left={
            (calls.length > rows.length ? `Top ${rows.length} of ${calls.length} calls by peak · ` : "") +
            (s?.scams ? `⚠ ${s.scams} scam ${s.scams === 1 ? "call" : "calls"} counted as misses · ` : "") +
            "Verified on Solana"
          }
        />
      </div>
    ),
    { width: 1200, height: 675 },
  );
}
