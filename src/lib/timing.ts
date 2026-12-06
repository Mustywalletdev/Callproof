import "server-only";

// Server timing logs, one line per step: "[callproof] 412ms  coingecko /onchain/...".
// Labels are paths only. Keys travel in headers, so they never appear here.
// Set CALLPROOF_TIMING=0 to silence.
const on = () => process.env.CALLPROOF_TIMING !== "0";

export async function timed<T>(label: string, work: () => Promise<T>): Promise<T> {
  if (!on()) return work();
  const t0 = performance.now();
  let failed = false;
  try {
    return await work();
  } catch (e) {
    failed = true;
    throw e;
  } finally {
    const ms = Math.round(performance.now() - t0);
    console.log(`[callproof] ${String(ms).padStart(5)}ms  ${label}${failed ? "  (failed)" : ""}`);
  }
}

// Shortens long addresses in labels so the log stays readable.
export const short = (s: string) => s.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, (a) => `${a.slice(0, 4)}…${a.slice(-4)}`);
