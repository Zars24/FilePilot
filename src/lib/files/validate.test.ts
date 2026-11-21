import { describe, expect, it } from "vitest";
import { LIMITS, matchesType, validateSelection, type FileLike } from "./validate";

const pdf: FileLike = { name: "a.pdf", size: 1024, type: "application/pdf" };

describe("validateSelection", () => {
  it("accepts a valid PDF selection", () => {
    expect(validateSelection([pdf], { accepts: ["application/pdf"], maxBytes: LIMITS.pdfBytes })).toEqual({
      ok: true,
    });
  });

  // Edge case: boundary value must pass (limit is inclusive).
  it("accepts a file exactly at the size limit", () => {
    const atLimit = { ...pdf, size: LIMITS.pdfBytes };
    expect(validateSelection([atLimit], { accepts: ["application/pdf"], maxBytes: LIMITS.pdfBytes }).ok).toBe(
      true,
    );
  });

  it("rejects oversized and wrong-type files with specific codes", () => {
    const result = validateSelection(
      [
        { name: "big.pdf", size: LIMITS.pdfBytes + 1, type: "application/pdf" },
        { name: "note.txt", size: 10, type: "text/plain" },
      ],
      { accepts: ["application/pdf"], maxBytes: LIMITS.pdfBytes },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.map((e) => e.code)).toEqual(["too-large", "bad-type"]);
  });

  it("accepts files whose MIME type the browser guessed differently", () => {
    // Safari reports CSV as application/vnd.ms-excel, Windows reports .md as "".
    expect(matchesType({ name: "a.csv", size: 10, type: "application/vnd.ms-excel" }, ["text/csv"])).toBe(
      true,
    );
    expect(matchesType({ name: "a.md", size: 10, type: "" }, ["text/markdown"])).toBe(true);
    expect(matchesType({ name: "a.exe", size: 10, type: "application/octet-stream" }, ["text/csv"])).toBe(
      false,
    );
  });

  it("rejects a selection over maxFiles", () => {
    const many = Array.from({ length: 3 }, (_v, i) => ({ ...pdf, name: `${i}.pdf` }));
    const result = validateSelection(many, { accepts: [], maxBytes: LIMITS.pdfBytes, maxFiles: 2 });
    expect(result.ok).toBe(false);
  });
});
