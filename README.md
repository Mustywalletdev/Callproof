# Hitrate

**The Dexscreener for callers.** Every token call, priced and onchain.

Paste a token call from X. Hitrate reads the exact minute it was posted and prices the token at that minute with CoinGecko's onchain data. It then shows how high the token went after the call and where it is now, and records the result on Solana where nobody can edit it. Every caller gets a public track record and a place on the leaderboard.

Built for **Long Tail**, the CoinGecko API x Superteam hackathon on Solana. Track: Analytics, Data & Media.

## Why

Callers are now paid to post tokens at scale, but there's no open way to check whose calls actually worked. Telegram call bots often show only the multiple from the call to today, which hides the run in between: a token called at $2K market cap that ran to $1M and fell to $7K shows as 3.5x, even though the call peaked at 500x. Hitrate shows both.

## Features

- **Call check:** paste an X post link to get the market cap at the call, the peak market cap after it and the market cap now, plus the peak and current multiples.
- **Onchain record:** when the post has the token's contract address, the call is written to Solana right away from one public ledger wallet. Calls matched by ticker or entered by hand wait for one click, so the user can check the token first.
- **Bulk import:** `/bulk` takes up to 25 X post links and checks and records them one at a time, with a live results table.
- **Live call page:** a price chart (log scale) that refreshes every 15 seconds.
- **Leaderboard:** callers ranked by the median peak multiple of their calls (3 calls minimum), filterable by 24h, 7d, 30d or all time. Call lists show each call's peak and current multiple.
- **Caller profiles:** every call by a caller in one table, plus their 2x hit rate.
- **Downloadable images:** a card for a single call and a report for a caller's period.
- **Caller verification:** a caller posts a short code from their X account to get a verified badge. The proof is recorded on Solana. Verifying never hides calls.

## How it works

1. **Call time.** X post IDs are snowflakes, so the post's millisecond timestamp is decoded from the ID. No X API needed.
2. **Token.** Read from the contract address or cashtag in the post, or entered by hand.
3. **Price at call.** The close of the minute candle that contains the post time, from `onchain/networks/solana/tokens/{address}/ohlcv/minute`. Falls back to hourly and then daily candles.
4. **Since the call.** Minute candles for the first ~16 hours, then hourly, then daily, so short spikes count. The candle containing the call is reduced to its close, so moves before the post never count.
5. **Live prices.** `onchain/simple/networks/solana/token_price/{addresses}` with market cap, in batches of 100. About 1 in 10 small tokens comes back without a market cap. For those, the FDV from `onchain/networks/solana/tokens/multi/{addresses}` is used instead, and the price is shown if that's missing too.
6. **Records.** Calls and verifications are SPL Memo transactions signed by the ledger wallet. The app reads that wallet's history with `getSignaturesForAddress` as its database, so anyone can audit every record on an explorer.

CoinGecko endpoints used: token data (single and multi), token pools, pool OHLCV (minute, hour and day), onchain simple token price and search pools (for cashtags).

## Setup

You need Node.js (LTS) installed.

```bash
npm install
```

Create a file called `.env.local` in the project folder. Never commit it. It's already in `.gitignore`.

```
COINGECKO_API_KEY=your-analyst-key
CALLPROOF_SECRET_KEY=your-ledger-wallet-secret
SOLANA_CLUSTER=devnet
CALLPROOF_MOCK=0
```

1. **CoinGecko key:** claim the free Analyst key from the hackathon page (the "Claim free Analyst API access" button). The app calls `pro-api.coingecko.com` by default, so `COINGECKO_API_BASE` is not needed.
2. **Ledger wallet:** run `node scripts/new-wallet.mjs`. It prints the wallet address and a secret. Put the secret in `CALLPROOF_SECRET_KEY`.
3. **Devnet SOL:** paste the wallet address into https://faucet.solana.com, choose devnet and request SOL.
4. **Run:** `npm run dev`, then open http://localhost:3000.

**Demo mode:** set `CALLPROOF_MOCK=1` to run with fake posts, prices and an in-memory ledger. No keys needed.

Optional:

- `SOLANA_RPC_URL` for a faster RPC than the public one. Used for sending transactions.
- `SOLANA_READ_RPC_URL` for reading the ledger. Defaults to the public RPC, because some providers (Helius) leave the memo text out of `getSignaturesForAddress`.
- `CALLPROOF_RECORD_LIMIT`: new records allowed per IP per hour (default 20). The count is kept in memory per server instance.
- `CALLPROOF_ADMIN_KEY`: any long random string. Entered in the "admin key" box on `/bulk`, it skips the hourly limit (for seeding calls). Keep it secret like the other keys.
- `CALLPROOF_TIMING=0` turns off the server timing logs (`[callproof] 412ms  coingecko /onchain/...`).

## Deploy (Vercel)

1. Push the repo to GitHub, then import it in Vercel.
2. Add `COINGECKO_API_KEY`, `CALLPROOF_SECRET_KEY` and `SOLANA_CLUSTER` in Project Settings → Environment Variables.
3. Deploy.

## Security

- The CoinGecko key and the wallet secret are only read on the server and never reach the browser.
- `.env*` files are git-ignored, except `.env.example`, which holds no real values.
- Never paste keys into code, the README, issues, screenshots or posts. Entries with leaked API keys are disqualified from the hackathon.

## Data

Data by [CoinGecko API](https://www.coingecko.com/en/api). The attribution appears on every page and every downloadable image.
