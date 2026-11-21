// Pure utility for page range parsing and filename generation.
// No DOM, no imports — safe to unit test.

export type PageRange = { start: number; end: number };

export function parsePageRanges(input: string, totalPages: number): PageRange[] {
  if (!input || input.trim() === "") return [];

  const trimmed = input.trim().toLowerCase();
  if (trimmed === "all") return [{ start: 1, end: totalPages }];

  const parts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
  const ranges: PageRange[] = [];

  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, parseInt(rangeMatch[1], 10));
      const end = Math.min(totalPages, parseInt(rangeMatch[2], 10));
      if (start <= end) ranges.push({ start, end });
    } else {
      const singleMatch = part.match(/^(\d+)$/);
      if (singleMatch) {
        const page = parseInt(singleMatch[1], 10);
        if (page >= 1 && page <= totalPages) {
          ranges.push({ start: page, end: page });
        }
      }
    }
  }

  return ranges;
}

export function expandRanges(ranges: PageRange[]): number[] {
  const pages: number[] = [];
  for (const r of ranges) {
    for (let i = r.start; i <= r.end; i++) {
      pages.push(i);
    }
  }
  return pages;
}

export function splitFilename(originalName: string, pageNum: number, totalPages: number): string {
  const base = originalName.replace(/\.pdf$/i, "");
  const padding = String(totalPages).length;
  return `${base}_page_${String(pageNum).padStart(padding, "0")}.pdf`;
}

export function pageLabel(pageNum: number, totalPages: number): string {
  return `Page ${pageNum} of ${totalPages}`;
}
