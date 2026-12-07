import { Board } from "@/components/Board";
import { ComingSoon } from "@/components/ComingSoon";
import { ScoreForm } from "@/components/ScoreForm";

export default function Home() {
  return (
    <div className="flex flex-col gap-16">
      <section className="pt-8 text-center">
        <h1 className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
          Every token call, priced and onchain.
        </h1>
        <p className="mt-3 text-sm font-medium uppercase tracking-widest text-emerald-400">The Dexscreener for callers</p>
        <p className="mx-auto mt-4 max-w-xl text-zinc-400">
          Paste a call from X. See where the token was at the call, how high it went after and where it is now.
          Every result is recorded on Solana.
        </p>
        <div className="mt-10">
          <ScoreForm />
        </div>
      </section>
      <Board />
      <ComingSoon />
    </div>
  );
}
