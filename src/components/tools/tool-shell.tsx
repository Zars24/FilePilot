"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { FileList } from "@/components/files/file-list";
import { ResultPanel } from "@/components/files/result-panel";
import { useTool, type ToolResult } from "@/components/files/use-tool";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";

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
  /** Tool-specific settings UI, shown in the workspace's right column. */
  settings?: ReactNode;
  /** Gate the run button on settings validity. */
  canRun?: boolean;
  /** Reorder files in the list (merge / organize). */
  sortable?: boolean;
  /** Notified after files are accepted (organize needs the bytes to build its page list). */
  onFiles?: (files: File[]) => void;
};

// File-tool workspace: source on the left, settings and actions on the right on
// desktop; one column on tablets and phones. Results take the full width because
// they are the outcome the user came for, not a sidebar detail.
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

  const errorPanel = error && (
    <Panel className="border-l-2 border-l-danger p-4">
      <p role="alert" className="text-sm text-danger-text">
        {error}
      </p>
    </Panel>
  );

  return (
    <div
      className="mx-auto flex w-full max-w-5xl flex-col gap-6"
      role="region"
      aria-label={label.title}
    >
      {/* Processing is announced once; results and errors have their own live
          regions inside the panels below. */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {busy ? `${dict.tool.statusProcessing}: ${dict.tool.fileCount(files.length)}` : ""}
      </div>

      {selecting && (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          {errorPanel}
          <Dropzone
            accept={accepts}
            multiple={multiple}
            onFiles={(incoming) => {
              addFiles(incoming);
              onFiles?.(incoming);
            }}
          />
        </div>
      )}

      {(staged || busy) && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.9fr)] lg:items-start">
          <section aria-labelledby="workspace-files" className="flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="workspace-files"
                className="font-mono text-meta uppercase tracking-[0.14em] text-muted"
              >
                {dict.tool.files}
              </h2>
              <span className="font-mono text-meta tabular-nums text-muted">{files.length}</span>
            </div>
            <FileList
              files={files}
              sortable={sortable}
              readOnly={busy}
              onRemove={removeFile}
              onReorder={reorder}
            />
          </section>

          <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
            {busy ? (
              <div className="flex flex-col gap-3 border-t border-rule pt-4">
                <p className="font-mono text-meta uppercase tracking-[0.14em] text-muted">
                  {dict.tool.statusProcessing}
                </p>
                {Object.entries(progress).map(([name, pct]) => (
                  <div key={name} className="flex items-center gap-3">
                    <span className="w-36 shrink-0 truncate font-mono text-meta text-muted" title={name}>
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
                        className="h-full rounded-full bg-progress-strong transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)] motion-reduce:transition-none"
                        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                      />
                    </div>
                    <span className="w-9 shrink-0 text-right font-mono text-meta text-muted tabular-nums">
                      {Math.round(pct)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {settings && (
                  <div className="flex flex-col gap-4 border-t border-rule pt-4">
                    <h2 className="font-mono text-meta uppercase tracking-[0.14em] text-muted">
                      {dict.tool.settings}
                    </h2>
                    {settings}
                  </div>
                )}

                {errorPanel}

                <div className="flex flex-col gap-2">
                  <Button
                    tone="primary"
                    className="min-h-11 w-full px-5"
                    disabled={!canRun || files.length === 0}
                    onClick={onRun}
                  >
                    {dict.tool.run}
                  </Button>
                  <Button tone="quiet" className="min-h-11 w-full" onClick={reset}>
                    {dict.tool.clear}
                  </Button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {state === "done" && <ResultPanel results={results} onReset={reset} />}
    </div>
  );
}
