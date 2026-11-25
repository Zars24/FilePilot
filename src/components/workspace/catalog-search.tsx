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
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          // Hash jump reaches the catalog even while it is still reveal-hidden.
          window.location.hash = "tools";
        }}
        placeholder={dict.search.placeholder}
        aria-controls="tools-list"
        className={cx(
          "border-ink/15 bg-surface shadow-raised",
          "focus:border-accent-text focus:shadow-[0_0_0_3px_var(--accent-wash)]",
          // One clear affordance only: the custom button below.
          "[&::-webkit-search-cancel-button]:hidden",
          large ? "h-14 pl-12 pr-12 text-base" : "pl-10 pr-10",
        )}
      />
      {query && (
        <button
          type="button"
          aria-label={dict.search.clear}
          title={dict.search.clear}
          onClick={() => setQuery("")}
          className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-xs text-muted transition-colors duration-[var(--duration-fast)] hover:bg-rule/40 hover:text-ink sm:size-8"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4l8 8m0-8l-8 8" />
          </svg>
        </button>
      )}
    </div>
  );
}
