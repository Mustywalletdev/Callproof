# Hitrate: submission pack

**Long Tail hackathon (CoinGecko API × Superteam) · Analytics, Data & Media track**

- Live app: https://hitratexyz.vercel.app
- Repository: https://github.com/Mustywalletdev/Callproof
- Ledger wallet (every record): https://explorer.solana.com/address/HQZnVYbXCaCMXoPMEH27z1WCa71vsEdqXUmCUaxgF4bw
- Docs: https://hitratexyz.vercel.app/docs · Vision: https://hitratexyz.vercel.app/vision

## One line

Hitrate is the Dexscreener for callers: it prices every token call on X at the minute it was posted and records it on Solana, so anyone can see whose calls actually work.

## Description

Token calls move small caps. A single post from a well-followed account can send a Solana token up tenfold in minutes, and calling has become a paid job: launchpads reward callers daily and projects buy posts by follower count. Yet there is no honest record of who is actually right. Losing calls are deleted, winning screenshots are cropped, and call bots report only the multiple from the call to today, which hides the run in between.

Hitrate keeps that record. Paste a link to any call on X and Hitrate reads the exact minute of the post from the post ID itself. It finds the token from the contract address or ticker in the post, prices it at the close of that minute using CoinGecko's onchain candles, and tracks it from there: the highest it went after the call, how long that took, and where it is now, in both multiples and market caps. A token called at a $2K market cap that ran to $1M and fell back to $7K shows as what it was: a 500x call that is 3.5x today.

Every call is then written to Solana as a memo transaction from one public wallet. Nobody can edit or delete it, not even Hitrate, and deleting the post on X changes nothing. The calls build into public track records: each caller gets a profile with their hit rate (the share of calls that reached 2x), their median peak and their best call, and the leaderboard ranks callers by median peak so one lucky call can't top it. Drained pools are flagged as scams and counted as misses, so a rug can't pass for a win. Callers can verify their account by posting a short code, and anyone can download a shareable image of a call or a caller's report.

The result is a scoreboard nobody controls, for a market that badly needs one: followers can check a caller before acting, projects can choose KOLs by results instead of follower counts, and good callers finally have proof.

## What we built during the hackathon

Everything below was built from scratch between 6 and 8 December 2026 and is live on Solana mainnet.

1. **Call scoring engine** (`src/lib/score.ts`): post time decoded from X snowflake IDs; entry price at the minute candle of the post with hourly and daily fallbacks; peak and low from minute, hourly and daily candles stitched together; multiples and market caps.
2. **Multi-pool price history** (`src/lib/coingecko.ts`): follows a token across its launchpad and DEX pools and picks the pool with the most volume each minute, so migrations don't hide the run.
3. **Solana ledger with no database** (`src/lib/solana.ts`): every call and verification is an SPL Memo transaction from one public wallet, and the app reads its own history back as its data store.
4. **Write-once recording** (`src/lib/record.ts`): a per-post lock, a recent-writes map and a fresh ledger read before every send, plus a per-IP hourly limit.
5. **Token matching**: contract address (recorded at once), ticker (the most liquid pool, confirmed by the user) or entered by hand.
6. **Leaderboard and caller profiles**: hit rate, median peak and best call, with 24h, 7d, 30d and all-time filters, and a 3-call minimum to be ranked.
7. **Live call pages**: log-scale chart from the call to now, refreshed every 15 seconds, linked to the transaction on the explorer.
8. **Scam warning**: tokens with under $100 of liquidity are flagged everywhere and counted as misses.
9. **Caller verification**: post a code from your X account; the proof is written to Solana.
10. **Bulk import**: check and record up to 25 calls at once.
11. **Shareable PNGs**: call cards and caller reports rendered on the server with `next/og`.
12. **Docs, vision and a mobile layout**: `/docs` checked line by line against the code, `/vision`, and phone-first cards and menu.

## Why Solana

Most of the calls Hitrate scores are for Solana tokens, so the record belongs where the trading happens. A call record has to be public, permanent and cheap to write at volume, and Solana is the one chain where all three hold at once: each record is a single memo transaction that costs 5,000 lamports (a fraction of a cent) and confirms in seconds, so recording every call anyone pastes is affordable. Because the records are plain memo transactions from one wallet, they need no custom program and no database: any explorer, indexer or app can read the full history with one standard RPC call and check it for themselves. That turns Hitrate's scores into open data that other Solana apps, wallets and bots can build on without asking permission.

## How it uses CoinGecko

All market data comes from the CoinGecko Onchain API (Analyst plan): token data, pools, pool and token OHLCV at minute, hour and day resolution, onchain simple token prices with market caps, multi-token data for supply and liquidity, and pool search for tickers. Every screen and every generated image says "Data by CoinGecko API".

## Team

- **Mustywalletdev**: product, design and engineering. Built the whole app, with Claude Code as a pair programmer.
