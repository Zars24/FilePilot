import type { ToolCategory } from "./registry";

// Pure tool search (blueprint §2.3: catalog/search derive from the registry).
// Accent- and case-insensitive; every whitespace token must match. Title hits
// rank above summary/category hits so the strongest match leads.
export type SearchDoc = {
  slug: string;
  category: ToolCategory;
  title: string;
  summary: string;
};

type NormalizedDoc = {
  title: string;
  summary: string;
  category: string;
  slug: string;
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function score(doc: NormalizedDoc, token: string): number {
  if (doc.title.startsWith(token)) return 3;
  if (doc.title.includes(token)) return 2;
  if (doc.category.includes(token)) return 2;
  if (doc.slug.includes(token)) return 2;
  if (doc.summary.includes(token)) return 1;
  return 0;
}

export function searchTools(query: string, docs: readonly SearchDoc[]): SearchDoc[] {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...docs];

  return docs
    .flatMap((doc, order) => {
      const normalized: NormalizedDoc = {
        title: normalize(doc.title),
        summary: normalize(doc.summary),
        category: normalize(doc.category),
        slug: normalize(doc.slug),
      };
      let total = 0;
      for (const token of tokens) {
        const value = score(normalized, token);
        if (value === 0) return []; // every token must match
        total += value;
      }
      return [{ doc, total, order }];
    })
    .sort((a, b) => b.total - a.total || a.order - b.order)
    .map((entry) => entry.doc);
}
