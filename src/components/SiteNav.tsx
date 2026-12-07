"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

const LINKS = [
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/calls", label: "Calls" },
  { href: "/verify", label: "Verify" },
  { href: "/docs", label: "Docs" },
  { href: "/vision", label: "Vision" },
  { href: "/about", label: "How it works" },
];

// Inline links on wider screens. On phones a menu button opens them in a
// dropdown right under the button, so they never wrap or get cut off.
// The current path streams in after prerendering, so dynamic pages stay
// cacheable. Until then the links show without the current page marked.
export function SiteNav() {
  return (
    <Suspense fallback={<Nav pathname="" />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <Nav pathname={usePathname()} />;
}

function Nav({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const box = useRef<HTMLDivElement>(null);
  // Close the menu after navigating.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // Tapping anywhere outside the button and menu closes it.
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", away);
    };
  }, [open]);

  const active = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      <nav className="hidden gap-5 text-sm whitespace-nowrap text-zinc-400 sm:flex">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={active(l.href) ? "text-zinc-50" : "hover:text-zinc-100"}
          >
            {l.label}
          </Link>
        ))}
      </nav>

      <div ref={box} className="relative sm:hidden">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:border-zinc-600"
        >
          <svg
            viewBox="0 0 20 20"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            {open ? (
              <path d="M5 5l10 10M15 5L5 15" />
            ) : (
              <path d="M3 6h14M3 10h14M3 14h14" />
            )}
          </svg>
        </button>

        {open && (
          <nav
            id="mobile-nav"
            className="absolute top-full right-0 z-40 mt-2 w-52 rounded-xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-xl shadow-black/50"
          >
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={
                  "block rounded-lg px-3 py-2.5 text-[15px] " +
                  (active(l.href)
                    ? "bg-zinc-900 text-zinc-50"
                    : "text-zinc-300 hover:bg-zinc-900/60")
                }
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
