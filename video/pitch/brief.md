# Pitch video brief

## Product

**Hitrate**: the Dexscreener for callers. Paste a token call from X and Hitrate prices it at the minute it was posted, shows how high it went and where it is now, and records it on Solana.

## Who it's for

- **Followers and traders** who act on calls and want to know which callers are worth trusting.
- **Projects and memecoin devs** choosing KOLs, who today can only see follower counts.
- **Good callers** who want proof of their record without screenshots.

## The pain

Calling tokens is a paid job now: Pump.fun's Callout Rewards pays callers daily, and agencies sell posts by follower count. But there's no honest record of who is right. Losing calls get deleted, winning screenshots get cropped, and call bots show only the multiple from the call to today, which hides the run in between.

## Why now

Paid calling went mainstream in 2026, and the money now follows reach, not results. A public, permanent scoreboard is the missing piece.

## The aha

Paste a real call link → in seconds Hitrate shows the market cap at the call, the peak after it and the value now → the call is written to Solana → the transaction is on the explorer. Then the caller's profile and the leaderboard show their whole record.

Payoff moment: the $timmy call by @stfuarti, called at a $35K market cap, peaked at **43.9x**, and is 5.1x now. Both numbers, on one screen, with the onchain receipt.

## Why it works (technical edge)

- The exact post time is decoded from the X post ID itself, to the millisecond.
- Prices come from CoinGecko's minute candles, merged across a token's pools.
- Every call is a Solana memo transaction from one public wallet: nobody can edit or delete it, and anyone can check it on an explorer.

## Team

One contributor in git history: **Mustywalletdev**, who did the product, design and engineering, with Claude Code as pair programmer (co-author on the commits).

## Banned from the video (unfinished or not demonstrable)

- Everything in "Coming soon": sign in with X, automatic tracking, Telegram, alerts, competitions, more chains.
- Caller verification end to end: it needs a post from the caller's own X account. The verify page exists, but no caller has verified on mainnet yet.
- Any claim of users, volume or traction beyond what the ledger shows (18 calls, 6 callers on mainnet on 9 Dec 2026).

## Time limit

The Long Tail listing names no video length, so the default applies: **3:00, ending by 2:57**.
