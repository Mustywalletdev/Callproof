import { MIN_CALLS } from "@/lib/stats";

export default function About() {
  const steps = [
    ["Read the call", "Every X post ID carries the exact millisecond it was posted. CallProof reads the time from the ID itself, then finds the token from the contract address or cashtag in the post."],
    ["Price it at the minute", "CoinGecko's onchain data gives the token's price in the minute candle of the post, including brand new Solana tokens trading on DEX pools and launchpads."],
    ["Track everything since", "CallProof follows the token from the call to now: the current price, the peak after the call and the worst point."],
    ["Write it to Solana", "The call, the token and the entry price are written in a memo transaction from one public ledger wallet. Anyone can open that wallet on an explorer and check every receipt. Nothing gets edited or deleted."],
    ["Build a record", `Each caller gets a profile with every call, their peak and current multiples and their 2x hit rate. The leaderboard ranks callers by the median peak of their calls, once they have ${MIN_CALLS} or more.`],
  ];
  return (
    <div className="mx-auto max-w-2xl pt-10">
      <h1 className="text-3xl font-semibold text-zinc-50">How it works</h1>
      <p className="mt-3 text-zinc-400">
        Callers are paid to post tokens now, but there is no open way to see whose calls actually worked. CallProof is a neutral
        scoreboard that anyone can check.
      </p>
      <ol className="mt-8 flex flex-col gap-6">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4">
            <span className="font-mono text-zinc-500">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="font-medium text-zinc-100">{t}</h2>
              <p className="mt-1 text-sm text-zinc-400">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-10 text-xs text-zinc-500">
        Multiples are measured from the price at the minute of the post. Peak is the highest price after the call. Hit rate (on
        caller profiles) is the share of calls that reached 2x at any point after the call.
        Data by CoinGecko API.
      </p>
    </div>
  );
}
