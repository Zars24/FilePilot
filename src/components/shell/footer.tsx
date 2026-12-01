"use client";

import Link from "next/link";
import { Mark, Wordmark } from "@/components/shell/brand";
import { useDict } from "@/components/providers/preferences";
import type { ToolCategory } from "@/features/registry";

// Catalog order, mirrored so the footer index matches the page above it.
const CATEGORIES: ToolCategory[] = ["pdf", "image", "audio", "video", "ai", "document", "text", "developer", "everyday"];

export function Footer() {
  const dict = useDict();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-rule">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr] md:gap-16">
        <div className="flex flex-col gap-4">
          <span className="inline-flex items-center gap-2">
            <Mark className="size-5 text-ink" />
            <Wordmark>{dict.app.name}</Wordmark>
          </span>
          <p className="max-w-sm text-sm leading-relaxed text-muted">{dict.footer.built}</p>
          <p className="inline-flex max-w-sm items-start gap-2 text-sm text-ink">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-text" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            {dict.footer.privacy}
          </p>
        </div>

        <nav aria-label={dict.nav.categories} className="flex flex-col gap-3">
          <h2 className="font-mono text-meta uppercase tracking-[0.14em] text-muted">
            {dict.nav.categories}
          </h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <li className="col-span-2">
              <Link href="/#tools" className="w-fit rounded-xs text-ink transition-colors duration-[var(--duration-fast)] hover:text-accent-text">
                {dict.nav.all}
              </Link>
            </li>
            {CATEGORIES.map((cat) => (
              <li key={cat}>
                <Link
                  href={`/#${cat}`}
                  className="w-fit rounded-xs text-muted transition-colors duration-[var(--duration-fast)] hover:text-ink"
                >
                  {dict.catalog[cat]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-rule">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-5 font-mono text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
          <span>
            © {year} {dict.app.name}
          </span>
          <span>{dict.app.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
