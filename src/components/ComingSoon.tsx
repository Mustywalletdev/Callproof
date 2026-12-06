// Planned features, shown on the home page. Plain text only: nothing here is live yet.
const items: [string, string][] = [
  [
    "Auto-tracking callers",
    "Follow a caller once. Every new post with a contract address gets priced and recorded on its own, no pasting needed.",
  ],
  [
    "Browser extension",
    "A CallProof score next to every call on X: entry, peak and now, right under the post.",
  ],
  [
    "Telegram bot",
    "Drop a post link in a group and the bot replies with the call's score and its Solana receipt.",
  ],
  [
    "Caller-paid receipts",
    "Callers connect a wallet and pay the Solana fee to record their own calls, so the ledger grows without one wallet paying for it.",
  ],
];

export function ComingSoon() {
  return (
    <section id="coming-soon">
      <h2 className="mb-3 text-sm font-medium text-zinc-200">Coming soon</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map(([title, text]) => (
          <div key={title} className="rounded-xl border border-dashed border-zinc-800 px-4 py-4">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-zinc-100">{title}</h3>
              <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] uppercase tracking-wide text-zinc-500">
                Soon
              </span>
            </div>
            <p className="mt-1.5 text-sm text-zinc-400">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
