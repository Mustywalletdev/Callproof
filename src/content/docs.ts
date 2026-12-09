// Content of /docs. Each "## " line starts a section. Lines starting "* " are a
// bulleted list, "1. " a numbered list, anything else a paragraph. In list
// items the first sentence is shown in bold. [text](url) makes a link.
// Every rule here was checked against src/lib/score.ts, stats.ts, verify.ts,
// record.ts and the record endpoint. Keep them in step when the code changes.

import { MIN_CALLS } from "@/lib/stats";
import { VISION, VISION_INTRO, VISION_LINE } from "./vision";

export const LEDGER_EXPLORER = "https://explorer.solana.com/address/HQZnVYbXCaCMXoPMEH27z1WCa71vsEdqXUmCUaxgF4bw";

export const DOCS = `
## What Hitrate is
Hitrate is an open scoreboard for token calls. Paste any call from X and Hitrate shows where the token was at the minute of the post, how high it went after and where it is now. Every call is recorded on Solana, so nobody can edit it later.
Every caller gets a public track record built from their real calls: their hit rate, their median peak and their best call. Anyone can check any number, because prices come from CoinGecko and every record sits in one public Solana wallet.

## Why Hitrate
Calling is a paid job now. Pump.fun launched Callout Rewards around August 2026 with a budget of about $15 million, paying callers daily in USDC ([source](https://pro.edgex.exchange/en-US/news/article/pump-fun-callout-rewards-follower-profit)). A Pump.fun co-founder reported $33M paid to nearly 55,000 callers ([source](https://crypto.news/pump-fun-alleged-100k-monthly-influencer-deal/)).
But there is no open way to check whose calls actually work. Losing calls get deleted, winning screenshots get cropped and nobody keeps score in one place.
Call bots also tend to show only the multiple from the call to today, which hides what happened in between. A token called at $2K market cap that ran to $1M and then fell to $7K shows as 3.5x today, even though the call peaked at 500x. Hitrate shows both: the peak since the call and the value now.

## What it does
* Check a call. Paste an X post link. Hitrate reads the exact post time, finds the token and prices it at that minute.
* See peak and now. The highest the token went after the call, for example 505x reached 3h after the post, next to where it is today, for example 3.5x.
* Read it as market caps. For example called at $2K, peaked at $1M, now $7K.
* Record it on Solana. The call, the token and the entry price are written onchain and can't be edited or removed.
* Follow it live. Every recorded call has its own page with a price chart. The price refreshes every 15 seconds while the page is open.
* Compare callers. The leaderboard ranks callers by median peak and shows each caller's hit rate, filtered by 24h, 7d, 30d or all time.
* Open a caller's profile. Every call by that caller in one table, with their hit rate, median peak and best call.
* Share it. Download an image of a single call, or a report of a caller's calls for the last 24 hours, 7 days, 30 days or all time.
* Add many calls at once. Paste up to 25 links on the [bulk import page](/bulk).
* Verify your account. Post a short code from your X account to get a verified badge.

## How a call is scored
1. Post time. Every X post ID carries the exact millisecond the post was made, so Hitrate reads the time from the ID itself.
2. Entry price. The closing price of the minute candle that contains the post time. If there's no minute data, it falls back to the hourly and then the daily candle. Once recorded, the entry price is fixed onchain.
3. Peak since call. The highest price after the call. The first 16 hours use 1-minute candles, then hourly candles up to about 41 days, then daily, so fast spikes on new tokens count. The live price counts too if it's higher. Price moves from before the post never count.
4. Now. The live price divided by the entry price.
5. Market caps. Prices multiplied by the token's current supply. For fixed-supply tokens, like most launchpad tokens, this matches the market cap at the time. If a token later burns or mints supply, the market caps shift slightly, but the multiples stay exact.
Hitrate shows both peak and now because they answer different questions. Peak tells you whether the call gave people a chance to profit. Now tells you where the token ended up.

## Hit rate and the leaderboard
* Hit rate. The share of a caller's calls that reached at least 2x at any point after the call.
* Median peak. The middle peak multiple across a caller's calls, so one lucky 500x can't hide ten dead calls.
* Ranking. The leaderboard ranks callers by median peak. Callers need at least ${MIN_CALLS} calls to get a rank. Callers with fewer are listed below the ranked ones, so one lucky call can't top the board.
* One call per token. If a caller posts the same token more than once, only their first post counts as the call. The later posts stay on the ledger and link back to it.
* Scam warning. When a token's pools hold less than $100 of liquidity, the liquidity was pulled (a rug pull) and its last price can't be traded. The call gets a scam warning, counts as a miss at 1x and can never be a caller's best call. The record itself stays on Solana.

## How tokens are found
1. Contract address in the post. The token is certain, so the call is checked and recorded straight away.
2. Ticker, such as $BONK. Hitrate picks the Solana token with that ticker that has the most liquid pool. Because tickers can be shared by copycat tokens, you confirm before it's recorded.
3. Entered by hand. If Hitrate can't find the token, paste the contract address or ticker into the token box. You confirm before it's recorded.
Only posts that X can show are recorded. A deleted or private post can still be checked by entering the token by hand, but it isn't recorded.
If a token is only minutes old, CoinGecko may not have its price data yet. Hitrate then says so and records nothing. Check the call again a few minutes later.

## Onchain records
Every call is a memo transaction on Solana sent from one public Hitrate wallet. It holds the post ID, the caller, the token, the entry price and the call time.
* No edits. A call is recorded once and can never be changed or removed. Deleting the X post doesn't delete the record.
* No cherry-picking. Anyone can record any public call, including a caller's losing ones. New recordings are limited per hour to keep spam off the ledger.
* Check it yourself. Every call page links to its transaction, and the full [ledger wallet](${LEDGER_EXPLORER}) can be opened on the Solana explorer.

## Architecture
Hitrate is a Next.js app on Vercel with no database. Solana is the database.
* Prices. Every price, candle, pool and market cap comes from CoinGecko's onchain API, on the server only. Candles from a token's pools are merged by volume, so a token that moves from a launchpad pool to a DEX pool is followed to wherever it trades.
* Post time. Read from the X post ID itself, which encodes the millisecond the post was made.
* Records. Each call is one SPL Memo transaction from the public ledger wallet. The app reads the wallet's history to build every list, so what you see is exactly what's onchain.
* Write once. A post is locked while it's being written, and the ledger is read again right before sending, so the same post can't be recorded twice.
* Live numbers. Peaks, live prices and liquidity are cached for a few minutes, so pages stay fast and a cached peak is never wrong, only a little behind.

## Verifying your account
1. Enter your X handle on the [verify page](/verify) and get your code.
2. Post the code from that account.
3. Paste the link to your post.
Hitrate checks that the post came from your account and contains your code, then gives your profile a verified badge. The proof is also recorded on Solana. You can delete the post afterwards.
Verifying proves the account is yours. It never lets you hide or remove calls.

## Where Hitrate is going
${VISION_INTRO}
${VISION.map((v) => `* ${v.title}. ${v.text}`).join("\n")}
${VISION_LINE} [See the vision](/vision).

## Who it's for
* Followers and traders. Check a caller's hit rate and every past call before acting on a new one.
* Memecoin devs. Check a caller's real record before bringing them in for a launch, instead of relying on follower counts or screenshots.
* Callers. Prove your track record without screenshots. Verify your account and share your call report.
* Projects and token teams. Pick KOLs for a campaign based on results, not follower counts.
* Launchpads and platforms. Check callers' public records before working with them.
* KOL agencies. Show clients what their callers deliver with 30-day call reports.
* Communities and alpha groups. Settle who the best caller in the group is.
* Researchers and journalists. Read the public ledger, where every call and entry price is open to check.

## Data
All prices, candles and market caps come from CoinGecko's onchain data, which covers new Solana tokens on launchpads like Pump.fun before they graduate.
Data by [CoinGecko API](https://www.coingecko.com/en/api).

## Coming soon
None of these are live yet.
* Sign in with X. Log in with one click instead of posting a code.
* Automatic call tracking. Calls from signed-in callers get recorded the moment they're posted.
* Telegram. Calls from public Telegram channels, and a Hitrate bot that channel owners can add to record every call automatically.
* Matching by tagged account. Finding the token when a post tags the project's X account instead of posting the contract address.
* Competitions. Caller competitions with a time window, token rules and a fixed scoring window, with final standings written to Solana.
* Alerts. Notifications when a caller you follow posts a call, or when a call hits 2x, 5x or 10x.
* More chains. Base, BNB Chain and other networks after Solana.

## FAQ
* Why does Hitrate say there's no trading data yet? The token is so new that CoinGecko doesn't have its price data yet. Nothing is recorded. Check the call again in a few minutes.
* Why does a call say Scam? Liquidity was pulled from the token's pool, so the price it shows can't be traded. Hitrate counts it as a miss instead of a gain.
* Can a caller remove a bad call? No. Every call is recorded on Solana and can't be edited or deleted, not even by Hitrate.
* Why isn't my Telegram call supported? Telegram support is coming. Public channels come first, then a bot for channel owners.
* Which chains are supported? Solana for now. More chains are coming.
* Does a ticker-only call count? Yes, but because many tokens can share a ticker, you confirm the token before the call is recorded.
* What happens if the X post is deleted? The record stays. The call, its time and its entry price are already on Solana.
`;
