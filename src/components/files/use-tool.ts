"use client";

import { useCallback, useReducer, useRef } from "react";
import { validateSelection } from "@/lib/files/validate";
import type { FileError, ValidateOptions } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";

// ── Types ──────────────────────────────────────────────────────────

export type ToolResult = { name: string; blob: Blob; mime: string };

export type FileWithState = {
  file: File;
  status: "pending" | "processing" | "done" | "error";
  error?: string;
};

export type UseToolOptions = {
  accepts: string[];
  multiple: boolean;
  maxFiles: number;
  maxBytes: number;
  process: (
    files: File[],
    onProgress: (file: string, percent: number) => void,
    signal: AbortSignal,
  ) => Promise<ToolResult[]>;
};

export type UseToolReturn = {
  files: FileWithState[];
  addFiles: (files: File[]) => void;
  removeFile: (index: number) => void;
  reorder: (from: number, to: number) => void;
  run: () => void;
  cancel: () => void;
  reset: () => void;
  state: "idle" | "validating" | "processing" | "done" | "error";
  results: ToolResult[];
  progress: Record<string, number>;
  error: string | null;
};

// ── State machine ──────────────────────────────────────────────────

type Action =
  | { type: "add"; files: FileWithState[] }
  | { type: "remove"; index: number }
  | { type: "reorder"; from: number; to: number }
  | { type: "set-processing" }
  | { type: "progress"; file: string; percent: number }
  | { type: "done"; results: ToolResult[] }
  | { type: "error"; message: string }
  | { type: "reset" };

type State = {
  files: FileWithState[];
  phase: "idle" | "validating" | "processing" | "done" | "error";
  results: ToolResult[];
  progress: Record<string, number>;
  error: string | null;
};

const INITIAL: State = {
  files: [],
  phase: "idle",
  results: [],
  progress: {},
  error: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "add":
      return {
        ...state,
        files: [...state.files, ...action.files],
        phase: "idle",
        error: null,
      };
    case "remove":
      return {
        ...state,
        files: state.files.filter((_, i) => i !== action.index),
      };
    case "reorder": {
      const files = [...state.files];
      const [moved] = files.splice(action.from, 1);
      files.splice(action.to, 0, moved);
      return { ...state, files };
    }
    case "set-processing":
      return {
        ...state,
        phase: "processing",
        results: [],
        progress: Object.fromEntries(state.files.map((f) => [f.file.name, 0])),
        error: null,
        files: state.files.map((f) => ({
          ...f,
          status: "processing" as const,
          error: undefined,
        })),
      };
    case "progress":
      return {
        ...state,
        progress: { ...state.progress, [action.file]: action.percent },
      };
    case "done":
      return {
        ...state,
        phase: "done",
        results: action.results,
        files: state.files.map((f) => ({ ...f, status: "done" as const, error: undefined })),
      };
    case "error":
      return { ...state, phase: "error", error: action.message };
    case "reset":
      return { ...INITIAL };
    default:
      return state;
  }
}

// ── Hook ───────────────────────────────────────────────────────────

export function useTool(opts: UseToolOptions): UseToolReturn {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const abortRef = useRef<AbortController | null>(null);
  const dict = useDict();

  const addFiles = useCallback(
    (incoming: File[]) => {
      const validateOpts: ValidateOptions = {
        accepts: opts.accepts,
        maxBytes: opts.maxBytes,
        maxFiles: opts.maxFiles,
      };
      const result = validateSelection(incoming, validateOpts);
      if (!result.ok) {
        const describe = (e: FileError) => {
          if (e.code === "too-many") return dict.tool.tooMany(e.count ?? incoming.length, e.max ?? 0);
          if (e.code === "too-large") return dict.tool.tooLarge(e.name ?? "", e.mb ?? 0);
          if (e.code === "bad-type") return dict.tool.badType(e.name ?? "", e.badType ?? "");
          return translateLabel(dict, e.message);
        };
        dispatch({
          type: "error",
          message: result.errors.map(describe).join("; "),
        });
        return;
      }

      const withState: FileWithState[] = incoming.map((file) => ({
        file,
        status: "pending" as const,
      }));
      dispatch({ type: "add", files: withState });
    },
    [opts.accepts, opts.maxBytes, opts.maxFiles, dict],
  );

  const removeFile = useCallback((index: number) => {
    dispatch({ type: "remove", index });
  }, []);

  const reorder = useCallback((from: number, to: number) => {
    dispatch({ type: "reorder", from, to });
  }, []);

  const run = useCallback(() => {
    if (state.files.length === 0) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    dispatch({ type: "set-processing" });

    const onProgress = (file: string, percent: number) => {
      dispatch({ type: "progress", file, percent });
    };

    opts
      .process(
        state.files.map((fw) => fw.file),
        onProgress,
        ctrl.signal,
      )
      .then((results) => {
        if (!ctrl.signal.aborted) {
          dispatch({ type: "done", results });
        }
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : translateLabel(dict, "Processing failed");
        dispatch({ type: "error", message });
      });
  }, [opts, state.files, dict]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    dispatch({ type: "reset" });
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    dispatch({ type: "reset" });
  }, []);

  return {
    files: state.files,
    addFiles,
    removeFile,
    reorder,
    run,
    cancel,
    reset,
    state: state.phase,
    results: state.results,
    progress: state.progress,
    error: state.error,
  };
}
