"use client";

import { useState } from "react";
import { shortAddr } from "@/lib/format";

// The token's contract address, shortened, copied in full on click.
export function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(address);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      title={`Copy ${address}`}
      className="group inline-flex items-center gap-1.5 font-mono text-xs text-zinc-500 hover:text-zinc-200"
    >
      <span>{shortAddr(address)}</span>
      {copied ? (
        <span className="font-sans text-emerald-400">copied</span>
      ) : (
        <svg viewBox="0 0 16 16" className="h-3 w-3 opacity-60 group-hover:opacity-100" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <rect x="5" y="5" width="8.5" height="8.5" rx="1.5" />
          <path d="M3 10.5V3.5A1 1 0 0 1 4 2.5h7" />
        </svg>
      )}
    </button>
  );
}
