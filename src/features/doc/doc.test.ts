import { describe, expect, it } from "vitest";
import { detectDelimiter, parseCsv, toCsv } from "./csv";
import { diffText } from "./text-diff";
import { markdownToBlocks, parseMarkdown } from "./markdown";
import { blocksFromPdfPages } from "./pdf-to-word";

describe("csv", () => {
  it("detects the delimiter of the first line", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2")).toBe("\t");
    expect(detectDelimiter("a,b\n1,2")).toBe(",");
  });

  it("round-trips quoted fields, newlines and quotes", () => {
    const rows = [
      ["name", "note"],
      ["Ada", 'says "hi", twice'],
      ["multi", "line\nbreak"],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });

  it("keeps empty trailing cells", () => {
    expect(parseCsv("a,b,\n1,2,")).toEqual([
      ["a", "b", ""],
      ["1", "2", ""],
    ]);
  });
});

describe("diffText", () => {
  it("marks additions, removals and unchanged lines", () => {
    const { lines, stats } = diffText("one\ntwo\nthree", "one\nTWO\nthree\nfour");
    expect(stats.unchanged).toBe(2);
    expect(stats.removed).toBe(1);
    expect(stats.added).toBe(2);
    const changed = lines.filter((l) => l.kind !== "same");
    expect(changed.map((l) => l.kind)).toEqual(["removed", "added", "added"]);
  });

  it("keeps identical input unchanged", () => {
    const { stats } = diffText("same\ntext", "same\ntext");
    expect(stats).toEqual({ added: 0, removed: 0, unchanged: 2 });
  });
});

describe("markdown", () => {
  it("parses headings, lists and tables", () => {
    const blocks = parseMarkdown("# Title\n\n- a\n- b\n\n| x | y |\n| --- | --- |\n| 1 | 2 |");
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "list", "table"]);
    const table = blocks[2];
    expect(table.kind === "table" && table.rows).toEqual([["1", "2"]]);
  });

  it("turns markdown into document blocks with a table header", () => {
    const blocks = markdownToBlocks("## Sub\n\npara\n\n| a | b |\n| --- | --- |\n| 1 | 2 |");
    expect(blocks[0]).toMatchObject({ kind: "heading", level: 2, text: "Sub" });
    const table = blocks.find((b) => b.kind === "table");
    expect(table && table.kind === "table" && table.rows[0]).toEqual(["a", "b"]);
  });
});

describe("blocksFromPdfPages", () => {
  it("keeps page breaks between pages and splits on blank lines", () => {
    const blocks = blocksFromPdfPages([
      { pageNumber: 1, text: "first paragraph\nstill first\n\nsecond" },
      { pageNumber: 2, text: "page two" },
    ]);
    expect(blocks.map((b) => b.kind)).toEqual(["paragraph", "paragraph", "pagebreak", "paragraph"]);
    expect(blocks[0].kind === "paragraph" && blocks[0].text).toBe("first paragraph still first");
  });
});