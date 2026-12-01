"use client";

import { cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import type { ToolCategory } from "@/features/registry";

// PDF first: it is FilePilot's main use case, then the other categories by how
// often people reach for them.
const ORDER: (ToolCategory | "all")[] = ["all", "pdf", "image", "audio", "video", "ai", "document", "text", "developer", "everyday"];

// Segmented filter. Scrolls sideways instead of wrapping on narrow screens, so
// the row stays one line and the catalog header keeps its shape.
export function CatalogTabs({ counts }: { counts: Record<ToolCategory | "all", number> }) {
  const dict = useDict();
  const { category, setCategory } = useWorkspace();

  return (
    <div
      role="group"
      aria-label={dict.nav.categories}
      className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex w-max items-center gap-1 sm:w-auto sm:flex-wrap">
        {ORDER.map((value) => {
          const active = category === value;
          const label = value === "all" ? dict.nav.all : dict.catalog[value];
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              aria-controls="tools-list"
              onClick={() => setCategory(value)}
              className={cx(
                "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xs border px-2.5 py-1.5 text-[13px] transition-colors duration-[var(--duration-fast)] sm:min-h-8",
                active
                  ? "border-ink bg-ink text-canvas"
                  : "border-rule bg-surface text-muted hover:border-ink/40 hover:text-ink",
              )}
            >
              {label}
              <span
                className={cx(
                  "font-mono text-meta tabular-nums",
                  active ? "text-canvas/70" : "text-muted",
                )}
              >
                {counts[value]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
