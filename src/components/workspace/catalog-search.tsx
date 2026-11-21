"use client";

import { useId } from "react";
import { Field, cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { useWorkspace } from "@/components/workspace/workspace-provider";

export function CatalogSearch({ size = "md" }: { size?: "md" | "lg" }) {
  const dict = useDict();
  const { query, setQuery } = useWorkspace();
  const id = useId();
  const large = size === "lg";

  return (
    <div className="relative w-full">
      <label htmlFor={id} className="sr-only">
        {dict.search.label}
      </label>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted",
          large ? "left-4 size-5" : "left-3 size-4",
        )}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <circle cx="11" cy="11" r="6" />
        <path d="M20 20l-4.3-4.3" />
      </svg>
      <Field
        id={id}
        type="search"
        role="searchbox"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={dict.search.placeholder}
        className={cx(
          "border-ink/15 bg-surface shadow-[0_1px_2px_rgba(21,22,15,0.05)]",
          "focus:border-accent-text focus:shadow-[0_0_0_3px_var(--accent-wash)]",
          large ? "h-14 pl-12 pr-4 text-base" : "pl-10",
        )}
      />
    </div>
  );
}
