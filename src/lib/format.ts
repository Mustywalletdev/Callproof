const SUB = "₀₁₂₃₄₅₆₇₈₉";

// Small-cap prices like 0.00001234 read as $0.0₄1234.
export function fmtPrice(p: number | null | undefined): string {
  if (p == null || !isFinite(p)) return "n/a";
  if (p >= 1) return "$" + p.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (p >= 0.01) return "$" + p.toFixed(4);
  const s = p.toFixed(20);
  const zeros = s.slice(2).match(/^0*/)?.[0].length ?? 0;
  const digits = s.slice(2 + zeros, 2 + zeros + 4);
  if (zeros < 4) return "$0." + "0".repeat(zeros) + digits;
  return "$0.0" + String(zeros).split("").map((d) => SUB[+d]).join("") + digits;
}

export function fmtPct(r: number | null | undefined): string {
  if (r == null || !isFinite(r)) return "n/a";
  const v = r * 100;
  if (Math.abs(v) >= 1000) return (v >= 0 ? "+" : "") + (r + 1).toFixed(1) + "x";
  return (v >= 0 ? "+" : "") + v.toFixed(Math.abs(v) < 10 ? 1 : 0) + "%";
}

export function tone(r: number | null | undefined): string {
  if (r == null) return "text-zinc-400";
  return r > 0 ? "text-emerald-400" : r < 0 ? "text-rose-400" : "text-zinc-300";
}

// For text on the light receipt paper.
export function toneInk(r: number | null | undefined): string {
  if (r == null) return "text-zinc-500";
  return r > 0 ? "text-emerald-700" : r < 0 ? "text-rose-700" : "text-zinc-800";
}

export function fmtTime(sec: number): string {
  return new Date(sec * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function ago(sec: number, nowSec = Date.now() / 1000): string {
  const d = Math.max(0, nowSec - sec);
  if (d < 3600) return Math.round(d / 60) + "m";
  if (d < 86400) return Math.round(d / 3600) + "h";
  return Math.round(d / 86400) + "d";
}

export const shortAddr = (a: string) => a.slice(0, 4) + "…" + a.slice(-4);

// Multiples the way call bots show them: 3.5x, 12x, 500x. Losses as -60%.
export function fmtX(x: number | null | undefined): string {
  if (x == null || !isFinite(x)) return "n/a";
  if (x < 1) return "-" + Math.round((1 - x) * 100) + "%";
  if (x < 10) return (Math.floor(x * 100) / 100).toFixed(2).replace(/\.?0+$/, "") + "x";
  if (x < 100) return (Math.floor(x * 10) / 10).toFixed(1).replace(/\.0$/, "") + "x";
  return Math.floor(x).toLocaleString("en-US") + "x";
}

export function toneX(x: number | null | undefined, ink = false): string {
  if (x == null) return ink ? "text-zinc-500" : "text-zinc-400";
  if (x >= 1) return ink ? "text-emerald-700" : "text-emerald-400";
  return ink ? "text-rose-700" : "text-rose-400";
}

export function fmtUsdShort(v: number | null | undefined): string {
  if (v == null || !isFinite(v)) return "n/a";
  const units: [number, string][] = [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
  for (const [n, u] of units) {
    if (v >= n) {
      const q = v / n;
      return "$" + (q >= 100 ? Math.round(q) : q.toFixed(1).replace(/\.?0+$/, "")) + u;
    }
  }
  return "$" + Math.round(v);
}
