import { VerifyFlow } from "@/components/VerifyFlow";

export default function VerifyPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 pt-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-50">Verify your X account</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Prove a profile is yours by posting a short code from your account. Verified callers get a badge on their profile and the
          leaderboard. Verifying never hides calls: anyone can still record any public call.
        </p>
      </div>
      <VerifyFlow />
    </div>
  );
}
