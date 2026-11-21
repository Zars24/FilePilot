// Pure conversion of pdf.js image data into RGBA bytes. No DOM — unit tested.
// pdf.js kinds: 1 = GRAYSCALE_1BPP, 2 = RGB_24BPP, 3 = RGBA_32BPP.

export const IMAGE_KIND = {
  GRAYSCALE_1BPP: 1,
  RGB_24BPP: 2,
  RGBA_32BPP: 3,
} as const;

export type PdfImageData = {
  width: number;
  height: number;
  kind: number;
  data?: Uint8Array | Uint8ClampedArray;
};

/**
 * Convert pdf.js image bytes to RGBA. Returns null for unsupported kinds or
 * unusable dimensions. Note RGBA_32BPP is sometimes RGB in practice, so the
 * byte length decides.
 */
export function toRGBA(img: PdfImageData): Uint8ClampedArray<ArrayBuffer> | null {
  const { width, height, data } = img;
  if (!data || width <= 0 || height <= 0) return null;
  const pixels = width * height;
  const out = new Uint8ClampedArray(new ArrayBuffer(pixels * 4));

  if (img.kind === IMAGE_KIND.RGBA_32BPP) {
    if (data.length >= pixels * 4) {
      out.set(data.subarray(0, pixels * 4));
      return out;
    }
    if (data.length < pixels * 3) return null;
    for (let i = 0; i < pixels; i++) {
      out[i * 4] = data[i * 3];
      out[i * 4 + 1] = data[i * 3 + 1];
      out[i * 4 + 2] = data[i * 3 + 2];
      out[i * 4 + 3] = 255;
    }
    return out;
  }

  if (img.kind === IMAGE_KIND.RGB_24BPP) {
    if (data.length < pixels * 3) return null;
    for (let i = 0; i < pixels; i++) {
      out[i * 4] = data[i * 3];
      out[i * 4 + 1] = data[i * 3 + 1];
      out[i * 4 + 2] = data[i * 3 + 2];
      out[i * 4 + 3] = 255;
    }
    return out;
  }

  if (img.kind === IMAGE_KIND.GRAYSCALE_1BPP) {
    const rowBytes = (width + 7) >> 3;
    if (data.length < rowBytes * height) return null;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const bit = (data[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
        const v = bit ? 0 : 255;
        const o = (y * width + x) * 4;
        out[o] = v;
        out[o + 1] = v;
        out[o + 2] = v;
        out[o + 3] = 255;
      }
    }
    return out;
  }

  return null;
}