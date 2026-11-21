"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { FileList } from "@/components/files/file-list";
import { ResultPanel } from "@/components/files/result-panel";
import { useTool, type ToolResult } from "@/components/files/use-tool";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";

// Copy pending central i18n keys (reported, not added here): shell.run,
// shell.clear, shell.filesProcessing, shell.resultsReady.
const COPY = {
  run: "Run",
  clear: "Clear",
} as const;

type ToolShellProps = {
  tool: ToolMeta;
  accepts: string[];
  multiple: boolean;
  maxFiles: number;
  maxBytes: number;
  process: (
    files: File[],
    onProgress: (file: string, percent: number) => void,
    signal: AbortSignal,
  ) => Promise<ToolResult[]>;
  /** Tool-specific settings UI, shown above the run button. */
  settings?: ReactNode;
  /** Gate the run button on settings validity. */
  canRun?: boolean;
  /** Reorder files in the list (merge / organize). */
  sortable?: boolean;
  /** Notified after files are accepted (organize needs the bytes to build its page list). */
  onFiles?: (files: File[]) => void;
};

export function ToolShell({
  tool,
  accepts,
  multiple,
  maxFiles,
  maxBytes,
  process: processFn,
  settings,
  canRun = true,
  sortable = false,
  onFiles,
}: ToolShellProps) {
  const dict = useDict();
  const label = dict.tools[tool.slug];

  const toolOpts = useMemo(
    () => ({ accepts, multiple, maxFiles, maxBytes, process: processFn }),
    [accepts, multiple, maxFiles, maxBytes, processFn],
  );

  const {
    files,
    addFiles,
    removeFile,
    reorder,
    run,
    reset,
    state,
    results,
    progress,
    error,
  } = useTool(toolOpts);

  const onRun = useCallback(() => {
    if (state !== "processing") run();
  }, [run, state]);

  const busy = state === "processing";
  const selecting = (state === "idle" || state === "error") && files.length === 0;
  const staged = (state === "idle" || state === "error") && files.length > 0;

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={label.title}>
      {/* Screen-reader announcements (blueprint §5.8). */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {busy ? `${dict.tool.fileCount(files.length)}` : ""}
        {state === "error" ? error : ""}
      </div>

      {selecting && (
        <Dropzone
          accept={accepts}
          multiple={multiple}
          onFiles={(incoming) => {
            addFiles(incoming);
            onFiles?.(incoming);
          }}
        />
      )}

      {staged && (
        <div className="flex flex-col gap-5">
          <FileList
            files={files}
            sortable={sortable}
            onRemove={removeFile}
            onReorder={reorder}
          />

          {error && (
            <Panel className="border-l-2 border-l-danger p-4">
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            </Panel>
          )}

          {settings && (
            <div className="flex flex-col gap-4 border-t border-rule pt-5">{settings}</div>
          )}

          <div className="flex flex-wrap gap-2.5 border-t border-rule pt-5">
            <Button
              tone="primary"
              className="min-h-11 px-5"
              disabled={!canRun || files.length === 0}
              onClick={onRun}
            >
              {COPY.run}
            </Button>
            <Button tone="quiet" className="min-h-11" onClick={reset}>
              {COPY.clear}
            </Button>
          </div>
        </div>
      )}

      {busy && (
        <div className="flex flex-col gap-5">
          <FileList
            files={files}
            sortable={false}
            onRemove={() => {}}
            onReorder={() => {}}
          />

          <div className="flex flex-col gap-3 rounded-[2px] border border-rule bg-surface p-4">
            {Object.entries(progress).map(([name, pct]) => (
              <div key={name} className="flex items-center gap-3">
                <span className="w-36 shrink-0 truncate font-mono text-[11px] text-muted" title={name}>
                  {name}
                </span>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(pct)}
                  aria-label={name}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-rule"
                >
                  <div
                    className="h-full rounded-full bg-progress transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)] motion-reduce:transition-none"
                    style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right font-mono text-[11px] text-muted tabular-nums">
                  {Math.round(pct)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {state === "done" && <ResultPanel results={results} onReset={reset} />}
    </div>
  );
}
