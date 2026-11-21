import { describe, expect, it } from "vitest";
import { IMAGE_KIND, toRGBA } from "./image-data";

describe("toRGBA", () => {
  it("expands RGB to opaque RGBA", () => {
    const out = toRGBA({ width: 2, height: 1, kind: IMAGE_KIND.RGB_24BPP, data: new Uint8Array([255, 0, 0, 0, 0, 255]) });
    expect(out).not.toBeNull();
    expect(Array.from(out!)).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
  });

  it("passes RGBA through", () => {
    const out = toRGBA({ width: 1, height: 1, kind: IMAGE_KIND.RGBA_32BPP, data: new Uint8Array([1, 2, 3, 4]) });
    expect(Array.from(out!)).toEqual([1, 2, 3, 4]);
  });

  it("treats a short RGBA buffer as RGB", () => {
    const out = toRGBA({ width: 1, height: 1, kind: IMAGE_KIND.RGBA_32BPP, data: new Uint8Array([9, 8, 7]) });
    expect(Array.from(out!)).toEqual([9, 8, 7, 255]);
  });

  it("decodes 1bpp grayscale rows", () => {
    // 8x1: bits 10101010 -> black, white, black, white...
    const out = toRGBA({ width: 8, height: 1, kind: IMAGE_KIND.GRAYSCALE_1BPP, data: new Uint8Array([0b10101010]) });
    expect(Array.from(out!.filter((_, i) => i % 4 === 0))).toEqual([0, 255, 0, 255, 0, 255, 0, 255]);
  });

  it("returns null for unsupported or short data", () => {
    expect(toRGBA({ width: 4, height: 4, kind: 99, data: new Uint8Array(64) })).toBeNull();
    expect(toRGBA({ width: 2, height: 2, kind: IMAGE_KIND.RGB_24BPP, data: new Uint8Array(3) })).toBeNull();
    expect(toRGBA({ width: 0, height: 0, kind: IMAGE_KIND.RGB_24BPP, data: new Uint8Array(0) })).toBeNull();
  });
});