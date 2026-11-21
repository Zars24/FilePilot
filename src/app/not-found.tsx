import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-5 py-16 sm:py-24">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent-text">404</p>
      <h1 className="max-w-[24ch] font-display text-3xl font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-4xl">
        This page could not be found.
      </h1>
      <p className="max-w-[52ch] text-sm leading-relaxed text-muted">
        The page you asked for is not here. It may have moved, or the link may be wrong.
      </p>
      <Link
        href="/"
        className="rounded-[2px] border border-accent-text bg-accent-text px-4 py-2 text-sm font-medium text-canvas transition-[filter] duration-[120ms] hover:brightness-110"
      >
        Back to FilePilot
      </Link>
    </div>
  );
}
