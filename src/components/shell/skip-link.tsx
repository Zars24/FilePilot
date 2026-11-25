"use client";

import { useDict } from "@/components/providers/preferences";

/** First focusable element on every page; copy follows the active locale. */
export function SkipLink() {
  const dict = useDict();

  return (
    <a
      href="#main"
      // Skip link must keep native focus behaviour: moving the sequential focus
      // start point is the whole point, so Lenis leaves this one alone.
      data-scroll-native=""
      className="absolute left-3 top-[-40px] z-[60] rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink transition-all duration-[var(--duration-fast)] focus:top-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {dict.nav.skip}
    </a>
  );
}
