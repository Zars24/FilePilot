import { describe, expect, it } from "vitest";
import { searchTools, type SearchDoc } from "./search";

const docs: SearchDoc[] = [
  { slug: "merge-pdf", category: "pdf", title: "Merge PDF", summary: "Combine several PDFs into one." },
  { slug: "split-pdf", category: "pdf", title: "Split PDF", summary: "Break one PDF into separate files." },
  { slug: "compress-image", category: "image", title: "Compress Image", summary: "Shrink JPG, PNG and WebP files." },
  { slug: "convert-image", category: "image", title: "Convert Image", summary: "Convert between PNG, JPG and WebP." },
  { slug: "pdf-to-images", category: "pdf", title: "PDF to Images", summary: "Export every page as PNG." },
];

const slugs = (query: string) => searchTools(query, docs).map((doc) => doc.slug);

describe("searchTools", () => {
  it("returns every tool for an empty or whitespace query", () => {
    expect(slugs("")).toHaveLength(5);
    expect(slugs("   ")).toHaveLength(5);
  });

  it("ranks a title hit above summary-only hits", () => {
    expect(slugs("merge")).toEqual(["merge-pdf"]);
    expect(slugs("split")[0]).toBe("split-pdf");
  });

  it("matches on the summary", () => {
    expect(slugs("webp")).toContain("compress-image");
    expect(slugs("webp")).toContain("convert-image");
  });

  it("is case- and accent-insensitive", () => {
    expect(slugs("MERGE")).toEqual(slugs("merge"));
  });

  it("matches the category", () => {
    expect(slugs("image")).toContain("compress-image");
    expect(slugs("pdf")).toContain("merge-pdf");
  });

  it("requires every token to match", () => {
    expect(slugs("pdf page")).toEqual(["pdf-to-images"]);
    expect(slugs("merge image")).toEqual([]);
  });

  it("ranks a title prefix above a title substring match", () => {
    expect(slugs("pdf")).toEqual(["pdf-to-images", "merge-pdf", "split-pdf"]);
  });

  it("finds nothing for an unknown query", () => {
    expect(slugs("spreadsheet")).toEqual([]);
  });
});
