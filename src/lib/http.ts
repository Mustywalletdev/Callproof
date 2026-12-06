import { ScoreError } from "./score";

export function errorResponse(e: unknown) {
  if (e instanceof ScoreError) {
    const retry = (e as { retryAfterSec?: number }).retryAfterSec;
    if (retry != null) {
      return Response.json({ error: e.message, rateLimited: true }, { status: 429, headers: { "retry-after": String(retry) } });
    }
    return Response.json({ error: e.message }, { status: 422 });
  }
  console.error(e);
  const msg = e instanceof Error ? e.message : "Something went wrong";
  // Never echo anything that could contain a key.
  return Response.json({ error: msg.replace(/x_cg_[a-z_]+=[^&\s]+/gi, "") }, { status: 500 });
}
