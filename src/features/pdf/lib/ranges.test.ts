import { describe, expect, it } from "vitest";
import { parsePageRanges, expandRanges, splitFilename } from "./ranges";

describe("parsePageRanges", () => {
  it("parses single page", () => {
    expect(parsePageRanges("3", 10)).toEqual([{ start: 3, end: 3 }]);
  });

  it("parses range", () => {
    expect(parsePageRanges("2-5", 10)).toEqual([{ start: 2, end: 5 }]);
  });

  it("parses comma-separated", () => {
    expect(parsePageRanges("1,3,5", 10)).toEqual([
      { start: 1, end: 1 },
      { start: 3, end: 3 },
      { start: 5, end: 5 },
    ]);
  });

  it("parses mixed ranges", () => {
    expect(parsePageRanges("1-3,5,7-9", 10)).toEqual([
      { start: 1, end: 3 },
      { start: 5, end: 5 },
      { start: 7, end: 9 },
    ]);
  });

  it('"all" returns full range', () => {
    expect(parsePageRanges("all", 25)).toEqual([{ start: 1, end: 25 }]);
  });

  it("clamps to total pages", () => {
    expect(parsePageRanges("1-100", 10)).toEqual([{ start: 1, end: 10 }]);
  });

  it("ignores out-of-range pages", () => {
    expect(parsePageRanges("99", 10)).toEqual([]);
  });

  it("rejects invalid input", () => {
    expect(parsePageRanges("abc", 10)).toEqual([]);
  });

  it("returns empty for empty input", () => {
    expect(parsePageRanges("", 10)).toEqual([]);
  });

  it("skips reversed ranges", () => {
    expect(parsePageRanges("5-3", 10)).toEqual([]);
  });
});

describe("expandRanges", () => {
  it("expands ranges to flat list", () => {
    expect(expandRanges([{ start: 1, end: 3 }, { start: 5, end: 5 }])).toEqual([1, 2, 3, 5]);
  });
});

describe("splitFilename", () => {
  it("generates padded filename", () => {
    expect(splitFilename("doc.pdf", 3, 12)).toBe("doc_page_03.pdf");
  });

  it("handles single-digit total", () => {
    expect(splitFilename("report.pdf", 1, 5)).toBe("report_page_1.pdf");
  });
});
