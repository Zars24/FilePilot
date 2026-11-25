"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

// Lenis wraps the browser's native scroll, so sticky positioning, focus scrolling
// and assistive tech keep working. One instance for the whole document; it is
// destroyed on unmount. `respectReducedMotion` is on by default, so smoothing
// turns itself off when the OS asks for reduced motion, without a reload.
export function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();
  const firstPath = useRef(true);

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      // Scrollable panes inside tools (tables, diffs, previews) keep their own
      // wheel input instead of handing it to the page.
      allowNestedScroll: true,
      // Stop residual momentum when a route link is clicked.
      stopInertiaOnNavigate: true,
      autoRaf: true,
    });
    lenisRef.current = lenis;

    // Same-page hash links: intercept so the jump is animated and the URL hash
    // still updates, instead of racing a native scrollIntoView. Cross-page hash
    // links keep their normal Next.js navigation; the route effect below then
    // honours the hash once the target exists.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      // Links that need native hash behaviour (skip link focus move) opt out.
      if (anchor.hasAttribute("data-scroll-native")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname !== window.location.pathname || !url.hash) return;

      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;

      event.preventDefault();
      window.history.pushState(null, "", url.hash);
      lenis.scrollTo(target);
    };

    document.addEventListener("click", onClick, true);

    return () => {
      document.removeEventListener("click", onClick, true);
      lenisRef.current = null;
      lenis.destroy();
    };
  }, []);

  // A new route starts at the top, or at the hash the link carried. First mount
  // is skipped so a reload keeps the browser's own scroll restoration.
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    const lenis = lenisRef.current;
    if (!lenis) return;

    const target = window.location.hash
      ? document.getElementById(decodeURIComponent(window.location.hash.slice(1)))
      : null;

    // scroll-margin on the target already clears the sticky header.
    lenis.scrollTo(target ?? 0, { immediate: true, force: true });
  }, [pathname]);

  return null;
}
