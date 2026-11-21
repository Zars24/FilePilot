import type { ReactNode } from "react";

// Brand register mark — the one bold gesture (blueprint §5.4/§5.9): a brass
// crosshair in a hairline square. Purely decorative; the accessible name comes
// from the adjacent wordmark or the link's aria-label.
export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <rect x="3.5" y="3.5" width="17" height="17" />
      <path d="M12 3v18M3 12h18" />
      <circle cx="12" cy="12" r="3.25" fill="var(--accent)" stroke="none" />
    </svg>
  );
}

export function Wordmark({ children }: { children: ReactNode }) {
  return (
    <span className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">
      {children}
    </span>
  );
}
