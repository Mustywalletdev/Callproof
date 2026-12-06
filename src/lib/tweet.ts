import { fetchTweet, type Tweet } from "react-tweet/api";
import { isMock, mockPostMissing, mockTweet } from "./mock";
import { timed } from "./timing";

// X (Twitter) post IDs are "snowflakes": the top bits are milliseconds since
// the Twitter epoch. That gives the exact post time without the X API.
const TWITTER_EPOCH = BigInt(1288834974657);

export function tweetIdToMs(id: string): number {
  return Number((BigInt(id) >> BigInt(22)) + TWITTER_EPOCH);
}

export function parseTweetId(input: string): string | null {
  const s = input.trim();
  if (/^\d{15,25}$/.test(s)) return s;
  const m = s.match(/(?:x\.com|twitter\.com)\/[^/]+\/status(?:es)?\/(\d{15,25})/i);
  return m ? m[1] : null;
}

export function parseHandleFromUrl(input: string): string | null {
  const m = input.match(/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status/i);
  return m && m[1].toLowerCase() !== "i" ? m[1] : null;
}

// found: X returned the post. missing: deleted, private or never existed.
// unknown: X couldn't be reached, so we can't tell.
export type PostStatus = "found" | "missing" | "unknown";

export type CallPost = {
  id: string;
  postedAt: number; // unix ms
  handle: string | null;
  name: string | null;
  avatar: string | null;
  text: string | null;
  status: PostStatus;
};

async function readTweet(id: string): Promise<{ status: PostStatus; t?: Tweet }> {
  try {
    const r = await timed("x post read", () => fetchTweet(id, { signal: AbortSignal.timeout(10_000) }));
    if (r.data) return { status: "found", t: r.data };
    return { status: r.notFound || r.tombstone ? "missing" : "unknown" };
  } catch {
    return { status: "unknown" };
  }
}

// Whether a recorded post still exists on X, cached for 10 minutes.
const gt = globalThis as unknown as { __postStatus?: Map<string, { at: number; status: PostStatus }> };
const statusCache = (gt.__postStatus ??= new Map());
const STATUS_TTL = 10 * 60 * 1000;

export async function postStatus(id: string): Promise<PostStatus> {
  if (isMock()) return mockPostMissing(id) ? "missing" : "found";
  const hit = statusCache.get(id);
  if (hit && Date.now() - hit.at < STATUS_TTL) return hit.status;
  const { status } = await readTweet(id);
  if (status !== "unknown") statusCache.set(id, { at: Date.now(), status });
  return status;
}

export async function fetchCallPost(id: string): Promise<CallPost> {
  const postedAt = tweetIdToMs(id);
  const none = (status: PostStatus): CallPost => ({ id, postedAt, handle: null, name: null, avatar: null, text: null, status });
  if (isMock()) return mockPostMissing(id) ? none("missing") : { id, postedAt, ...mockTweet(id), status: "found" };
  try {
    const { status, t } = await readTweet(id);
    if (!t) return none(status);
    statusCache.set(id, { at: Date.now(), status: "found" });
    const handle = t.user?.screen_name ?? null;
    // Long posts ("note tweets") come back cut at 280 characters, often right
    // before the contract address. react-tweet only says the post is long
    // (note_tweet holds an id, not the text), so fetch the full text elsewhere.
    const isLong = Boolean(t.note_tweet);
    const text = (isLong ? await timed("x long post text", () => fetchLongText(id, handle)) : null) ?? t.text ?? null;
    return {
      id,
      postedAt,
      handle,
      name: t.user?.name ?? null,
      avatar: t.user?.profile_image_url_https ?? null,
      text,
      status: "found",
    };
  } catch {
    // The timestamp alone is enough to score, but not to record.
    return none("unknown");
  }
}

// Full text of a long post from the public fxtwitter API. Returns null on any
// failure so scoring falls back to the short text and the manual token box.
async function fetchLongText(id: string, handle: string | null): Promise<string | null> {
  try {
    const res = await fetch(`https://api.fxtwitter.com/${handle ?? "i"}/status/${id}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { tweet?: { id?: string; text?: string } };
    return j.tweet?.id === id && j.tweet.text ? j.tweet.text : null;
  } catch {
    return null;
  }
}

export type TokenRef =
  | { kind: "address"; value: string }
  | { kind: "cashtag"; value: string };

// Solana mint addresses are base58 strings of 32 to 44 characters.
const SOLANA_ADDRESS = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;
const CASHTAG = /\$([A-Za-z][A-Za-z0-9_]{1,14})\b/g;

export function findTokenRefs(text: string | null): TokenRef[] {
  if (!text) return [];
  const refs: TokenRef[] = [];
  for (const m of text.matchAll(SOLANA_ADDRESS)) refs.push({ kind: "address", value: m[0] });
  for (const m of text.matchAll(CASHTAG)) {
    const v = m[1].toUpperCase();
    if (!["SOL", "USDC", "USDT"].includes(v) || refs.length === 0) refs.push({ kind: "cashtag", value: v });
  }
  return refs;
}

export function isSolanaAddress(s: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}
