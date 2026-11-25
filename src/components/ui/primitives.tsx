import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";

// Shared Tailwind recipes so focus/hover/active states stay consistent and are
// written once. See blueprint §5.4 (motion) and §5.8 (a11y).

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function Panel({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx("rounded-xs border border-rule bg-surface", className)}
      {...rest}
    />
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary" | "quiet";
};

export function Button({ tone = "secondary", className, type = "button", ...rest }: ButtonProps) {
  const base =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xs border px-3 py-2 text-sm font-medium sm:min-h-9 " +
    "transition-[background-color,border-color,color,filter] duration-[var(--duration-fast)] ease-[var(--ease-out)] " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text " +
    "disabled:cursor-not-allowed disabled:opacity-50";
  const tones = {
    // Brass fill with bone text is only 2.7:1, so primary buttons use the
    // darkened brass token: bone text on it is 5.9:1, and in dark mode the roles
    // flip (pit text on brass, 6.5:1).
    primary: "border-accent-text bg-accent-text text-canvas hover:brightness-110 active:brightness-95",
    secondary: "border-rule bg-surface text-ink hover:border-ink/40 hover:bg-canvas active:bg-rule/40",
    quiet: "border-transparent bg-transparent text-ink hover:bg-rule/30 active:bg-rule/50",
  } as const;

  return <button type={type} className={cx(base, tones[tone], className)} {...rest} />;
}

export function Field({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        "min-h-11 w-full rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink sm:min-h-9",
        "placeholder:text-muted transition-[border-color,box-shadow] duration-[var(--duration-fast)]",
        "hover:border-ink/30 focus:border-accent-text focus:shadow-[0_0_0_3px_var(--accent-wash)]",
        className,
      )}
      {...rest}
    />
  );
}

export function Badge({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: "muted" | "accent" | "soon";
  className?: string;
}) {
  const tones = {
    muted: "border-rule text-muted",
    accent: "border-accent-text/50 text-accent-text",
    soon: "border-rule text-muted",
  } as const;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-xs border px-1.5 py-0.5",
        "font-mono text-meta leading-none tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusDot({ tone = "muted" }: { tone?: "muted" | "progress" }) {
  const color = tone === "progress" ? "bg-progress-strong" : "bg-muted";
  return <span aria-hidden="true" className={cx("inline-block size-1.5 rounded-full", color)} />;
}
