"use client";

import { useEffect, useRef, useState } from "react";

// An ⓘ that explains a label. Opens on hover, keyboard focus or tap, and
// closes on tap elsewhere or Escape. The bubble is fixed-positioned, so
// scrolling table wrappers can't clip it.
export function Hint({ text }: { text: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const show = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const width = 224;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - width / 2), window.innerWidth - width - 8);
    setPos({ top: r.bottom + 8, left });
  };
  const hide = () => setPos(null);

  useEffect(() => {
    if (!pos) return;
    const away = (e: Event) => {
      if (!btn.current?.contains(e.target as Node)) hide();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && hide();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [pos]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={text}
        aria-expanded={pos != null}
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
        onFocus={show}
        onBlur={hide}
        // A tap fires hover, focus and click together, so click only opens.
        // Tapping anywhere else closes it.
        onClick={(e) => {
          e.stopPropagation();
          show();
        }}
        className="ml-1 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full align-middle text-[13px] leading-none text-zinc-500 hover:text-zinc-200 focus:text-zinc-200 focus:outline-none"
      >
        ⓘ
      </button>
      {pos && (
        <span
          role="tooltip"
          style={{ top: pos.top, left: pos.left, width: 224 }}
          className="pointer-events-none fixed z-50 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-left text-xs leading-snug font-normal normal-case tracking-normal whitespace-normal text-zinc-200 shadow-lg shadow-black/40"
        >
          {text}
        </span>
      )}
    </>
  );
}
