"use client";

import { Badge, StatusDot, cx } from "@/components/ui/primitives";
import { mimeLabel } from "@/lib/files/mime";
import type { FileWithState } from "@/components/files/use-tool";

// Copy pending central i18n keys (reported, not added here): files.moveUp,
// files.moveDown, files.remove, files.status.*
const COPY = {
  moveUp: "Move up",
  moveDown: "Move down",
  remove: "Remove",
  processing: "Processing",
  done: "Done",
  error: "Error",
} as const;

type FileListProps = {
  files: FileWithState[];
  sortable: boolean;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Middle-truncate a filename, keeping the extension (blueprint §5.8). */
export function truncateMiddle(name: string, maxLen = 30): string {
  if (name.length <= maxLen) return name;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot) : "";
  const base = dot > 0 ? name.slice(0, dot) : name;
  const keep = maxLen - ext.length - 3;
  if (keep < 2) return name.slice(0, maxLen - 3) + "...";
  const head = Math.ceil(keep / 2);
  const tail = keep - head;
  return base.slice(0, head) + "..." + base.slice(base.length - tail) + ext;
}

export function FileList({ files, sortable, onRemove, onReorder }: FileListProps) {
  if (files.length === 0) return null;

  return (
    <ul className="flex flex-col gap-px overflow-hidden rounded-[2px] border border-rule bg-rule">
      {files.map((fw, i) => (
        <li
          key={`${fw.file.name}-${i}`}
          className={cx(
            "flex items-center gap-3 bg-surface px-3 py-2",
            fw.status === "error" && "bg-danger/5",
          )}
        >
          {sortable && (
            <span className="flex shrink-0 flex-col">
              <button
                type="button"
                aria-label={`${COPY.moveUp} ${fw.file.name}`}
                disabled={i === 0}
                onClick={() => onReorder(i, i - 1)}
                className="flex size-11 items-center justify-center rounded-[2px] text-muted transition-colors duration-[var(--duration-fast)] hover:text-ink disabled:opacity-25 sm:size-6"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M8 12V4m0 0L4 8m4-4l4 4" />
                </svg>
              </button>
              <button
                type="button"
                aria-label={`${COPY.moveDown} ${fw.file.name}`}
                disabled={i === files.length - 1}
                onClick={() => onReorder(i, i + 1)}
                className="flex size-11 items-center justify-center rounded-[2px] text-muted transition-colors duration-[var(--duration-fast)] hover:text-ink disabled:opacity-25 sm:size-6"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M8 4v8m0 0l4-4m-4 4l-4-4" />
                </svg>
              </button>
            </span>
          )}

          <span className="flex size-6 shrink-0 items-center justify-center">
            {fw.status === "processing" ? (
              <span
                role="img"
                aria-label={COPY.processing}
                className="inline-block size-3 animate-spin rounded-full border-2 border-progress border-t-transparent motion-reduce:animate-none"
              />
            ) : fw.status === "done" ? (
              <svg viewBox="0 0 16 16" role="img" aria-label={COPY.done} className="size-4 text-progress" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M3 8l3 3 7-7" />
              </svg>
            ) : fw.status === "error" ? (
              <svg viewBox="0 0 16 16" role="img" aria-label={COPY.error} className="size-4 text-danger" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M4 4l8 8m0-8l-8 8" />
              </svg>
            ) : (
              <StatusDot tone="muted" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-ink" title={fw.file.name}>
              {truncateMiddle(fw.file.name)}
            </p>
            <span className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
              <span className="font-mono tabular-nums">{formatBytes(fw.file.size)}</span>
              <Badge tone="muted">{mimeLabel(fw.file.type)}</Badge>
              {fw.error && <span className="text-danger">{fw.error}</span>}
            </span>
          </div>

          <button
            type="button"
            aria-label={`${COPY.remove} ${fw.file.name}`}
            onClick={() => onRemove(i)}
            className="flex size-11 shrink-0 items-center justify-center rounded-[2px] text-muted transition-colors duration-[var(--duration-fast)] hover:bg-danger/10 hover:text-danger sm:size-8"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 4l8 8m0-8l-8 8" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
}
