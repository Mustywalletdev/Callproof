import { Suspense } from "react";
import { ReceiptView } from "@/components/ReceiptView";

export default function ReceiptPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-zinc-500">Loading call…</p>}>
      <ReceiptView />
    </Suspense>
  );
}
