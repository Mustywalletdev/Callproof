# Technical walkthrough script

Target 2:45 (limit 3:00, end by 2:57). Real VS Code and its terminal only. About 145 words a minute.

| Timecode | Voiceover | file:lines on screen |
| --- | --- | --- |
| 0:00–0:15 | Hitrate scores token calls from X. It prices each call with CoinGecko's onchain candles and records it on Solana, which is also its only data store. The code that matters is in source lib: score, coingecko, record and solana. | Explorer: `src/` expanded to `src/lib/`. |
| 0:15–0:30 | A check starts in the score route. It reads the ledger in parallel, scores the call, and if the token came from a contract address, hands the card to record card. | `src/app/api/score/route.ts:11-31` |
| 0:30–0:45 | Score call parses the post ID. The post time comes from the ID itself: shift the snowflake right twenty two bits and add the Twitter epoch. That's the exact millisecond, with no X API. | `src/lib/tweet.ts:7-11` |
| 0:45–1:05 | Price at asks for minute, hour and day candles at once and keeps the finest one that contains the post time. Path since stitches minute candles for the first sixteen hours, then hourly, then daily. Line ninety five cuts any candle from before the call to its close, so moves before the post never count. | `src/lib/score.ts:50-95` |
| 1:05–1:25 | Tokens move from a launchpad pool to a DEX pool mid-run, so following one pool misses the peak. Get candles fetches every pool, and merge by volume keeps, for each minute, the pool with the most volume. | `src/lib/coingecko.ts:186-240` |
| 1:25–1:45 | Records are SPL memo transactions from one wallet. Encode memo writes the tag and a JSON record, write memo appends the memo instruction, sends it, and polls until it's confirmed. There is no database: the app reads this wallet's history back with get signatures for address. | `src/lib/solana.ts:43`, `:73-75`, `:201-231` |
| 1:45–2:20 | The hardest bug was duplicates. Our first RPC returned null memo text, so the ledger looked empty and every post looked new. Reads now go to an RPC that returns memos, and memos hidden refuses to treat a memo-less history as empty. Record card adds a per-post lock, a recent-writes map, and a fresh confirmed read right before it sends. | `src/lib/solana.ts:128-150`, then `src/lib/record.ts:37-79` |
| 2:20–2:45 | Here's the proof. The type check and lint pass with no output, and the production build compiles every route. | Terminal: `npx tsc --noEmit`, `npx eslint src`, `npm run build` |
| 2:45–2:55 | Next: a shared lock store so writes stay single across server instances, and indexing the ledger so reads scale past one thousand records. | Explorer: `src/lib/` |
