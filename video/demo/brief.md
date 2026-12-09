# Demo video brief

## Product

**Hitrate**: the Dexscreener for callers. Paste a token call from X and Hitrate prices it at the minute it was posted, shows how high it went and where it is now, and records it on Solana.

## Main flow (the aha)

1. Home page: paste the link to a real call on X (@stfuarti's $RIGBY post, which has the contract address).
2. Hitrate reads the post time from the post ID, finds the token, and prices it at that minute with CoinGecko candles.
3. The scorecard: market cap at the call, peak market cap after it, market cap now, and the multiples.
4. Because the post has a contract address, the call is recorded on Solana straight away.
5. Open the transaction on the Solana explorer: the memo holds the post ID, caller, token, entry price and call time.

Run on **devnet** against the app's devnet ledger, which holds the same 17 real calls as mainnet, so the transaction is real and costs nothing.

## Secondary features (ranked by value to the user)

1. **Call page with peak vs now**: $timmy by @stfuarti, called at $35K, peaked 43.9x, now about 5x, with the live chart.
2. **Leaderboard and caller profile**: hit rate, median peak, best call, period filters.
3. **Scam warning**: a drained pool flagged instead of shown as a 39,000x win (live on mainnet: $PUMPFROG).
4. **Share images**: the PNG call card and caller report.

All four are live and confirmed working on 9 Dec 2026.

## Banned

- Coming-soon features (sign in with X, auto-tracking, Telegram, alerts, competitions, more chains).
- Caller verification end to end (needs a post from the caller's own X account).

## Time limit

No length named by the Long Tail listing: 3:00 default, ending by 2:57.
