// Shared bits for the downloadable PNG cards (rendered with next/og).
export const C = {
  bg: "#09090b",
  panel: "#18181b",
  line: "#27272a",
  text: "#fafafa",
  muted: "#a1a1aa",
  dim: "#71717a",
  up: "#34d399",
  down: "#fb7185",
};

export const colorX = (x: number | null | undefined) => (x == null ? C.muted : x >= 1 ? C.up : C.down);

export function chartPath(points: { t: number; p: number }[], entry: number, W: number, H: number) {
  if (points.length < 2) return null;
  const L = (p: number) => Math.log(Math.max(p, 1e-18));
  const ps = points.map((x) => L(x.p)).concat(L(entry));
  const min = Math.min(...ps);
  const max = Math.max(...ps);
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const y = (p: number) => H - 4 - ((L(p) - min) / Math.max(1e-30, max - min)) * (H - 8);
  return {
    d: points.map((pt, i) => `${i ? "L" : "M"}${x(pt.t).toFixed(1)},${y(pt.p).toFixed(1)}`).join(" "),
    entryY: y(entry),
    up: points[points.length - 1].p >= entry,
  };
}

export function Metric({ label, value, color = C.text, size = 40 }: { label: string; value: string; color?: string; size?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", fontSize: 20, color: C.dim }}>{label}</div>
      <div style={{ display: "flex", fontSize: size, color, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

export function Footer({ left }: { left: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: C.dim }}>
      <div style={{ display: "flex" }}>{left}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <svg width="22" height="22" viewBox="0 0 64 64">
          <rect x="1" y="1" width="62" height="62" rx="15" fill="#09090b" stroke="#27272a" strokeWidth="2" />
          <path d="M17 45 L28 33 L35 39 L49 21" fill="none" stroke="#34d399" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="17" cy="45" r="6" fill="#f43f5e" stroke="#09090b" strokeWidth="2.5" />
        </svg>
        CallProof · Data by CoinGecko API
      </div>
    </div>
  );
}
