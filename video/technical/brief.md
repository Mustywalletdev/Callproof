# Technical walkthrough brief

## What the system does

Hitrate scores token calls posted on X: it prices each call at the minute it was posted with CoinGecko onchain candles and records it as an SPL Memo transaction on Solana, which doubles as the app's only data store.

## Main flow in execution order

1. `src/components/ScoreForm.tsx:68`: the form submits; `:36` posts the link to `/api/score`.
2. `src/app/api/score/route.ts:11`: `POST` starts a ledger read in parallel (`:17`) and scores the call (`:18`).
3. `src/lib/score.ts:157`: `scoreCall` parses the post ID, reads the post, resolves the token (`:163`) and calls `scoreWith` (`:164`).
4. `src/lib/tweet.ts:7-10`: `tweetIdToMs` shifts the snowflake ID right 22 bits and adds the Twitter epoch: the exact post time, no X API.
5. `src/lib/score.ts:50`: `priceAt` asks for minute, hour and day candles at once and keeps the finest one that contains the post time.
6. `src/lib/score.ts:73-95`: `pathSince` stitches minute (first ~16.5 h), hour and day candles; `:95` reduces candles from before the call to their close, so pre-call moves never count.
7. `src/lib/coingecko.ts:211`: `getCandles` fetches each pool's OHLCV; `:186` `mergeByVolume` picks the pool with the most volume per interval (`:202`).
8. `src/lib/score.ts:167`, `:201`: `scoreWith` walks the path for peak and low and computes multiples and market caps.
9. `src/app/api/score/route.ts:24`: a contract-address match goes to `recordCard`.
10. `src/lib/record.ts:23`, `:49`, `:57`, `:64`: in-flight lock per post ID, then a fresh ledger read, then `writeReceipt`.
11. `src/lib/solana.ts:43`, `:73`, `:210`, `:225`: memo `callproof:v1 {json}` appended with `getAddMemoInstruction`, sent, then polled until `confirmed`.
12. `src/lib/solana.ts:144`: reads go back through `getSignaturesForAddress` with `confirmed` commitment; `src/lib/stats.ts:36` turns the ledger into caller stats.

## Key decisions

1. **Solana as the database** (`solana.ts:144`, `:210`). Alternative: Postgres plus an optional anchor hash. Why this wins: every record is public and immutable by construction, there's no database to run, and the app reads exactly what anyone can audit. Cost: 5,000 lamports a record and reads capped by `getSignaturesForAddress` paging.
2. **Post time from the snowflake** (`tweet.ts:9-10`). Alternative: the X API's `created_at`. Why: free, exact to the millisecond, and works for deleted posts.
3. **Multi-pool candles merged by volume** (`coingecko.ts:186-208`). Alternative: CoinGecko's token-level OHLCV, which follows one pool. Why: launchpad tokens migrate pools mid-run; one pool misses the peak.

## Hardest problem

Duplicate writes. The mainnet ledger had 54 memos for 31 posts because the first RPC (Helius) returned `memo: null` from `getSignaturesForAddress`, so the ledger looked empty and every post looked new. Solved in two places:

- `solana.ts:42`, `:128-150`: reads go to an RPC that returns memo text, and `memosHidden` refuses to treat a memo-less history as empty if the transactions ran the memo program.
- `record.ts:9-79`: a per-post in-flight promise, a 15-minute recent map and a confirmed-commitment re-read right before sending.

## Proof commands

- `npx tsc --noEmit`: type-check, no output on success.
- `npx eslint src`: lint, no output on success.
- `npm run build`: production build, lists all routes.

There is no automated test suite in the repo; the build and type-check are the proof.

## Time limit

No length named by the Long Tail listing: 3:00 default, ending by 2:57.
