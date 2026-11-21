import { describe, expect, it } from "vitest";
import { mimeLabel } from "./mime";

describe("mimeLabel", () => {
  it("maps known MIME types to their short label", () => {
    expect(mimeLabel("application/pdf")).toBe("PDF");
    expect(mimeLabel("image/jpeg")).toBe("JPG");
    expect(mimeLabel("image/webp")).toBe("WebP");
  });

  it("is case-insensitive on the input", () => {
    expect(mimeLabel("IMAGE/PNG")).toBe("PNG");
  });

  it("falls back to the uppercased subtype for unknown types", () => {
    expect(mimeLabel("image/heic")).toBe("HEIC");
    expect(mimeLabel("weird")).toBe("WEIRD");
  });
});
