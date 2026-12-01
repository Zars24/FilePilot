"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Mark, Wordmark } from "@/components/shell/brand";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { LanguageSwitcher } from "@/components/shell/language-switcher";
import { useDict } from "@/components/providers/preferences";

// Header stays anchored during page transitions (see ::view-transition-group(site-header)).
// Links follow the catalog order (PDF first) so the header and the page never
// disagree; the full set only fits from `lg`, below that it moves into the menu.
export function Header() {
  const dict = useDict();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  const links = [
    { href: "/#tools", label: dict.nav.all },
    { href: "/#pdf", label: dict.nav.pdf },
    { href: "/#image", label: dict.nav.image },
    { href: "/#audio", label: dict.nav.audio },
    { href: "/#video", label: dict.nav.video },
    { href: "/#ai", label: dict.nav.ai },
    { href: "/#document", label: dict.nav.document },
    { href: "/#text", label: dict.nav.text },
    { href: "/#developer", label: dict.nav.developer },
    { href: "/#everyday", label: dict.nav.everyday },
  ];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="sticky top-0 z-50 border-b border-rule bg-canvas/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:h-16 sm:px-6">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-2 rounded-xs py-1 pr-2 text-ink"
          aria-label={dict.nav.home}
        >
          <Mark className="size-5 text-ink" />
          <Wordmark>{dict.app.name}</Wordmark>
        </Link>

        <nav aria-label={dict.nav.categories} className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex items-center rounded-xs px-2.5 py-1.5 text-[13px] text-muted transition-colors duration-[var(--duration-fast)] hover:bg-rule/30 hover:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          <button
            ref={menuButton}
            type="button"
            aria-label={open ? dict.nav.close : dict.nav.menu}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex size-11 items-center justify-center rounded-xs border border-rule bg-surface text-ink transition-colors duration-[var(--duration-fast)] hover:border-ink/40 lg:hidden sm:size-8"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label={dict.nav.categories}
          className="menu-in max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-rule bg-canvas lg:hidden"
        >
          <ul className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-px bg-rule px-4 py-4 sm:px-6">
            {links.map((link, index) => (
              <li key={link.href} className={index === 0 ? "col-span-2 bg-canvas" : "bg-canvas"}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex h-full items-center border-b border-rule/60 px-3 py-3 text-sm text-ink transition-colors duration-[var(--duration-fast)] hover:bg-rule/30"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
