# Hitrate: notes for Claude Code

Hitrate scores token calls posted on X. It prices each call at the minute it was posted with CoinGecko onchain data and records it on Solana. It is an entry for the Long Tail hackathon (CoinGecko API x Superteam), Analytics, Data & Media track. Submissions close 15 Dec 2026, 23:59 UTC.

## Stack

- Next.js 16 (App Router, Cache Components on), TypeScript, Tailwind v4.
- Read `node_modules/next/dist/docs/` before changing routing, caching or route handlers. This Next version differs from older ones.
- `@solana/kit` and `@solana-program/memo` for Solana. `react-tweet/api` to read public posts without the X API. `next/og` for the PNG cards.

## Where things are

- `src/lib/coingecko.ts`: all CoinGecko calls (server only).
- `src/lib/score.ts`: entry price, peak, low, market caps, multiples.
- `src/lib/solana.ts`: memo writes and reading the ledger wallet's history (calls and verifications).
- `src/lib/ledger.ts` and `src/lib/stats.ts`: live leaderboard data and caller stats.
- `src/lib/verify.ts`: caller verification by posted code.
- `src/lib/mock.ts`: demo mode data (`CALLPROOF_MOCK=1`).
- `src/lib/record.ts` and `src/lib/ratelimit.ts`: writing a call onchain, the per-IP hourly limit and the admin key that skips it.
- `src/lib/timing.ts`: `[callproof]` server timing logs. Labels are paths only, never keys.
- `src/components/BulkImport.tsx`: the `/bulk` page.
- Recording: `/api/score` records automatically when the token came from a contract address in the post. Ticker or hand-entered matches go through `/api/record` after the user confirms.
- `src/app/api/*`: route handlers. `src/components/*`: UI.

## Rules

- Never print, log, commit or hardcode `COINGECKO_API_KEY`, `CALLPROOF_SECRET_KEY` or `CALLPROOF_ADMIN_KEY`. They live only in `.env.local` and in Vercel's environment settings. Leaked keys disqualify the entry.
- Every screen or image that shows CoinGecko data must say "Data by CoinGecko API".
- Scoring rules: entry = close of the minute candle containing the post time. Peak and low only use prices after the call. Multiples = price / entry price.
- Verifying a caller must never let them hide or remove calls.
- The product was renamed from CallProof to Hitrate. Never change the onchain memo tags `callproof:v1` and `callproof:verify:v1` or the `CALLPROOF_` env var names: existing calls and verifications are read back by those tags.
- The CoinGecko key is an Analyst plan key: use `pro-api.coingecko.com` with the `x-cg-pro-api-key` header. Limit: 500 requests a minute.

## Status

Live on Solana mainnet at https://hitratexyz.vercel.app (Vercel, deploys from `main` on GitHub). Ledger reads use the public RPC (`SOLANA_READ_RPC_URL` overrides it), sends use `SOLANA_RPC_URL` (Helius), because Helius leaves memo text out of `getSignaturesForAddress`.
