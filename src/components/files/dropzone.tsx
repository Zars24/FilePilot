"use client";

import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from "react";
import { cx } from "@/components/ui/primitives";
import { matchesType } from "@/lib/files/validate";

// Uses COPY constants (i18n tool.run/clear etc. available but these are
// generic labels that don't fit the existing dict.tool.* slots).

// Copy pending central i18n keys (reported, not added here): dropzone.empty,
// dropzone.hint, dropzone.badType. Uses dict.states.* where it fits.
const COPY = {
  empty: "Drop files here",
  hint: "or click to browse",
  badType: "Unsupported file type",
} as const;

type DropzoneProps = {
  accept: string[];
  multiple: boolean;
  onFiles: (files: File[]) => void;
};

// Dropzone keeps its own accept check only for the inline error; parsing rules
// live in validateSelection so both stay in sync.
export function Dropzone({ accept, multiple, onFiles }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [typeError, setTypeError] = useState<string | null>(null);

  const pick = (list: FileList) => {
    const accepted = Array.from(list).filter((f) => matchesType(f, accept));
    if (accepted.length === 0) {
      setTypeError(`${COPY.badType}. ${accept.join(" / ")}`);
      return;
    }
    setTypeError(null);
    onFiles(multiple ? accepted : accepted.slice(0, 1));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) pick(e.dataTransfer.files);
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const onDragLeave = (e: DragEvent) => {
    // Ignore leaves that fire when moving over child nodes.
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragOver(false);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) pick(e.target.files);
    e.target.value = "";
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        role="button"
        tabIndex={0}
        aria-describedby={typeError ? "dropzone-error" : undefined}
        onClick={() => inputRef.current?.click()}
        onKeyDown={onKey}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={cx(
          "relative flex min-h-[168px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[2px] border border-dashed p-6 text-center sm:min-h-[190px] sm:p-8",
          "transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]",
          dragOver
            ? "border-accent bg-accent/5 ring-1 ring-inset ring-accent"
            : "border-rule bg-surface hover:border-ink/30 hover:bg-canvas/60",
        )}
      >
        {/* Corner ticks — blueprint §5.4 */}
        <span
          aria-hidden="true"
          className={cx(
            "pointer-events-none absolute inset-0 transition-opacity duration-[var(--duration-fast)]",
            dragOver ? "opacity-100" : "opacity-0",
          )}
        >
          <span className="absolute left-3 top-3 size-4 border-l-2 border-t-2 border-accent" />
          <span className="absolute right-3 top-3 size-4 border-r-2 border-t-2 border-accent" />
          <span className="absolute bottom-3 left-3 size-4 border-b-2 border-l-2 border-accent" />
          <span className="absolute bottom-3 right-3 size-4 border-b-2 border-r-2 border-accent" />
        </span>

        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={cx(
            "size-7 transition-colors duration-[var(--duration-fast)] sm:size-8",
            dragOver ? "text-accent-text" : "text-muted",
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
        </svg>

        <p className="text-sm font-medium text-ink">{COPY.empty}</p>
        <p className="max-w-[42ch] break-words font-mono text-[11px] leading-relaxed text-muted">
          {accept.join(" / ")} · {COPY.hint}
        </p>

        <input
          ref={inputRef}
          type="file"
          accept={accept.join(",")}
          multiple={multiple}
          onChange={onChange}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
        />
      </div>

      {typeError && (
        <p id="dropzone-error" role="alert" className="text-sm text-danger">
          {typeError}
        </p>
      )}
    </div>
  );
}
