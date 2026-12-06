// The CallProof mark: the red dot is the call, the green line is the price after it.
export function LogoMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="1" y="1" width="62" height="62" rx="15" fill="#09090b" stroke="#27272a" strokeWidth="2" />
      <path d="M17 45 L28 33 L35 39 L49 21" fill="none" stroke="#34d399" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17" cy="45" r="6" fill="#f43f5e" stroke="#09090b" strokeWidth="2.5" />
    </svg>
  );
}
