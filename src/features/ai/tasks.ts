"use client";

import { loadImage } from "@/features/image/canvas";
import {
  MODELS,
  canvasFor,
  getSession,
  runOnce,
  runTiledScaled,
  toNchw,
  type LoadProgress,
  type Pixels,
} from "./onnx";

// Task wrappers around the ONNX plumbing. Every function takes RGBA pixels and
// returns pixels, so the image tools and the video tool share the same code.

export type { Pixels };
export type Progress = (percent: number) => void;

/** Decode an image file, downscaled so its longest side fits `maxSide`. */
export async function readPixels(blob: Blob, maxSide = 1024): Promise<Pixels> {
  const image = await loadImage(blob);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const { canvas, ctx } = canvasFor(width, height);
  ctx.drawImage(image as CanvasImageSource, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  canvas.width = 0;
  canvas.height = 0;
  return { data, width, height };
}

export function pixelsToCanvas(pixels: Pixels) {
  const { canvas, ctx } = canvasFor(pixels.width, pixels.height);
  ctx.putImageData(new ImageData(pixels.data, pixels.width, pixels.height), 0, 0);
  return canvas;
}

export async function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png"): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The browser could not export the image."))),
      type,
    ),
  );
}

// ── Model tasks ────────────────────────────────────────────────────

function relay(onProgress: Progress) {
  return (pct: number, phase: "download" | "init") =>
    onProgress(phase === "download" ? pct * 0.4 : 40);
}

/** Real-ESRGAN 4× super resolution, tiled so peak memory stays flat. */
export async function upscalePixels(source: Pixels, onProgress: Progress = () => {}): Promise<Pixels> {
  const session = await getSession("upscale", relay(onProgress) as LoadProgress);
  return runTiledScaled(session, source, {
    tile: 192,
    scale: MODELS.upscale.scale,
    overlap: 8,
    onTile: (done, total) => onProgress(40 + (done / total) * 60),
  });
}

/** SwinIR colour denoising on fixed 128×128 tiles, blended with the original. */
export async function denoisePixels(
  source: Pixels,
  blend: number,
  onProgress: Progress = () => {},
): Promise<Pixels> {
  const session = await getSession("swinir", relay(onProgress) as LoadProgress);
  const clean = await runTiledScaled(session, source, {
    tile: MODELS.swinir.tile,
    overlap: 8,
    onTile: (done, total) => onProgress(40 + (done / total) * 60),
  });

  const mix = Math.max(0, Math.min(1, blend));
  if (mix >= 1) return clean;

  const data = new Uint8ClampedArray(clean.data.length);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = source.data[i] * (1 - mix) + clean.data[i] * mix;
    data[i + 1] = source.data[i + 1] * (1 - mix) + clean.data[i + 1] * mix;
    data[i + 2] = source.data[i + 2] * (1 - mix) + clean.data[i + 2] * mix;
    data[i + 3] = 255;
  }
  return { data, width: clean.width, height: clean.height };
}

/**
 * U²-Net salient-object matte. The model sees a 320×320 squashed copy; the mask
 * is scaled back with bilinear smoothing, which doubles as edge feathering.
 */
export async function mattePixels(source: Pixels, onProgress: Progress = () => {}): Promise<Float32Array> {
  const session = await getSession("u2netp", relay(onProgress) as LoadProgress);
  const size = MODELS.u2netp.size;

  const squashed = canvasFor(size, size);
  const from = pixelsToCanvas(source);
  squashed.ctx.drawImage(from, 0, 0, size, size);
  const pixels = squashed.ctx.getImageData(0, 0, size, size).data;
  squashed.canvas.width = 0;
  from.width = 0;

  const mask = await runOnce(session, toNchw(pixels, size, size), [1, 3, size, size]);

  const maskCanvas = canvasFor(size, size);
  const image = maskCanvas.ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const value = Math.max(0, Math.min(1, mask.data[i])) * 255;
    image.data[i * 4] = value;
    image.data[i * 4 + 1] = value;
    image.data[i * 4 + 2] = value;
    image.data[i * 4 + 3] = 255;
  }
  maskCanvas.ctx.putImageData(image, 0, 0);

  const scaled = canvasFor(source.width, source.height);
  scaled.ctx.imageSmoothingEnabled = true;
  scaled.ctx.imageSmoothingQuality = "high";
  scaled.ctx.drawImage(maskCanvas.canvas, 0, 0, source.width, source.height);
  const maskPixels = scaled.ctx.getImageData(0, 0, source.width, source.height).data;

  maskCanvas.canvas.width = 0;
  scaled.canvas.width = 0;
  onProgress(100);

  const out = new Float32Array(source.width * source.height);
  for (let i = 0; i < out.length; i++) out[i] = maskPixels[i * 4] / 255;
  return out;
}

/** Composite a matte onto the source, as transparency or over a solid colour. */
export function applyMatte(source: Pixels, mask: Float32Array, background?: string): Pixels {
  const data = new Uint8ClampedArray(source.data.length);
  const [br, bg, bb] = background ? hexToRgb(background) : [0, 0, 0];

  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const alpha = Math.max(0, Math.min(1, mask[i]));
    if (background) {
      data[p] = source.data[p] * alpha + br * (1 - alpha);
      data[p + 1] = source.data[p + 1] * alpha + bg * (1 - alpha);
      data[p + 2] = source.data[p + 2] * alpha + bb * (1 - alpha);
      data[p + 3] = 255;
    } else {
      data[p] = source.data[p];
      data[p + 1] = source.data[p + 1];
      data[p + 2] = source.data[p + 2];
      data[p + 3] = alpha * 255;
    }
  }

  return { data, width: source.width, height: source.height };
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const int = Number.parseInt(full, 16);
  if (!Number.isFinite(int)) return [0, 0, 0];
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}
