"use client";

import Link from "next/link";
import { useDict } from "@/components/providers/preferences";

export default function NotFound() {
  const dict = useDict();

  return (
    <div className="flex flex-col items-start gap-5 py-16 sm:py-24">
      <p className="font-mono text-meta uppercase tracking-[0.18em] text-accent-text">404</p>
      <h1 className="max-w-[24ch] font-display text-3xl font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-4xl">
        {dict.notFound.title}
      </h1>
      <p className="max-w-[52ch] text-sm leading-relaxed text-muted">{dict.notFound.body}</p>
      <Link
        href="/"
        className="rounded-xs border border-accent-text bg-accent-text px-4 py-2 text-sm font-medium text-canvas transition-[filter] duration-[var(--duration-fast)] hover:brightness-110"
      >
        {dict.notFound.back}
      </Link>
    </div>
  );
}
