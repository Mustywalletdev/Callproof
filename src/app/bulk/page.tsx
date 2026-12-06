import { BulkImport } from "@/components/BulkImport";

export const metadata = { title: "Paste many calls · CallProof" };

export default function BulkPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 pt-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-50">Paste many calls</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Up to 25 X post links. Each one is checked in turn. Calls with a contract address in the post are recorded on Solana right
          away. Calls matched by ticker wait for you to confirm the token. Prices are from CoinGecko.
        </p>
      </div>
      <BulkImport />
    </div>
  );
}
