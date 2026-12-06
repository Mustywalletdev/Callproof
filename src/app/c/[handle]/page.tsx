import { Suspense } from "react";
import { CallerView } from "@/components/CallerView";

export default function CallerPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-zinc-500">Loading…</p>}>
      <CallerView />
    </Suspense>
  );
}
