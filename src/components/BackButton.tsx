"use client";

import { usePathname, useRouter } from "next/navigation";

// Shown on every page except home. Goes back to wherever the visitor came
// from on this site, or home when the page was opened from somewhere else
// (a link shared on X, say), so Back never leaves CallProof.
export function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === "/") return null;
  return (
    <button
      onClick={() => {
        const ref = document.referrer;
        const fromElsewhere = ref !== "" && new URL(ref).origin !== window.location.origin;
        if (!fromElsewhere && window.history.length > 1) router.back();
        else router.push("/");
      }}
      className="mb-4 text-sm text-zinc-400 hover:text-zinc-100"
    >
      ← Back
    </button>
  );
}
