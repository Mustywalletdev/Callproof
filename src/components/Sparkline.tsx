type Pt = { t: number; p: number };

export function Sparkline({
  points,
  entry,
  pre = [],
  callAt,
  callLabel,
  className = "h-36 w-full",
}: {
  points: Pt[];
  entry: number;
  pre?: Pt[]; // price before the call, drawn greyed out
  callAt?: number; // unix sec of the call
  callLabel?: string; // shown when hovering the call marker
  className?: string;
}) {
  if (points.length < 2) return <div className="py-10 text-center text-xs text-zinc-500">not enough data yet</div>;
  const W = 300;
  const H = 120;
  const call = callAt ?? points[0].t;
  // The lead-in joins the main line at the entry price.
  const lead = pre.length ? [...pre.filter((x) => x.t < call), { t: call, p: entry }] : [];
  // Log scale: a 500x run and a 50% dip both stay readable.
  const L = (p: number) => Math.log(Math.max(p, 1e-18));
  const ps = [...lead, ...points].map((x) => L(x.p)).concat(L(entry));
  const min = Math.min(...ps);
  const max = Math.max(...ps);
  const t0 = lead.length ? lead[0].t : points[0].t;
  const t1 = points[points.length - 1].t;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const y = (p: number) => H - 4 - ((L(p) - min) / Math.max(1e-30, max - min)) * (H - 8);
  const path = (pts: Pt[]) => pts.map((pt, i) => `${i ? "L" : "M"}${x(pt.t).toFixed(1)},${y(pt.p).toFixed(1)}`).join(" ");
  const up = points[points.length - 1].p >= entry;
  const cx = x(call);

  // Marker position in % of the box. The SVG stretches to fit, so the marker
  // is HTML on top to stay round.
  const left = (cx / W) * 100;
  const top = (y(entry) / H) * 100;
  // Keep the hover label inside the chart near the edges.
  const labelPos =
    (left < 20 ? "left-0" : left > 80 ? "right-0" : "left-1/2 -translate-x-1/2") +
    (top < 30 ? " top-full mt-1" : " bottom-full mb-1");

  return (
    <div className={"relative " + className}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label="price before and since the call">
        {lead.length > 1 && (
          <>
            <rect x="0" y="0" width={cx} height={H} fill="#27272a" opacity="0.35" />
            <path d={path(lead)} fill="none" stroke="#71717a" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
          </>
        )}
        <line x1={cx} x2={W} y1={y(entry)} y2={y(entry)} stroke="#52525b" strokeDasharray="3 3" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={path(points)} fill="none" stroke={up ? "#34d399" : "#fb7185"} strokeWidth="1.75" vectorEffect="non-scaling-stroke" />
      </svg>
      {callAt != null && (
        <div className="group absolute -translate-x-1/2 -translate-y-1/2 p-2" style={{ left: `${left}%`, top: `${top}%` }}>
          <span className="block h-[7px] w-[7px] rounded-full bg-red-500 shadow-[0_0_0_2px_rgba(9,9,11,0.9)] transition-transform group-hover:scale-125" />
          <div
            className={`pointer-events-none absolute whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 opacity-0 shadow-lg transition-opacity group-hover:opacity-100 ${labelPos}`}
          >
            <span className="font-medium text-red-400">Call</span>
            {callLabel && <span className="text-zinc-400"> · {callLabel}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
