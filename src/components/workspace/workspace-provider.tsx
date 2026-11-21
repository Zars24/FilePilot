"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { ToolCategory } from "@/features/registry";

// Workspace UI state (blueprint §2.5): URL params + React state, no global store.
// Search text and the active category filter live here so the hero search field
// and the catalog stay in sync.
type Filter = ToolCategory | "all";

type WorkspaceState = {
  query: string;
  setQuery: (value: string) => void;
  category: Filter;
  setCategory: (value: Filter) => void;
  clear: () => void;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Filter>("all");

  const value = useMemo<WorkspaceState>(
    () => ({ query, setQuery, category, setCategory, clear: () => { setQuery(""); setCategory("all"); } }),
    [query, category],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return value;
}
