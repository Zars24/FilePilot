"use client";
// Image geometry operations: resize, crop, rotate/flip, watermark, collage.
// Canvas based, no uploads.

import { createCanvasHandle, loadImage, type ImageFormat } from "@/features/image/canvas";

export type { ImageFormat };

export type ResizeOptions = {
  width: number;
  height: number;
  keepAspect: boolean;
  format: ImageFormat;
  quality: number;
};

export async function resizeImage(blob: Blob, opts: ResizeOptions): Promise<Blob> {
  if (opts.width < 1 || opts.height < 1) throw new Error("Width and height must be at least 1 pixel.");
  const img = await loadImage(blob);
  const sourceW = img.width;
  const sourceH = img.height;

  let width = Math.round(opts.width);
  let height = Math.round(opts.height);
  if (opts.keepAspect) {
    const ratio = Math.min(width / sourceW, height / sourceH);
    width = Math.max(1, Math.round(sourceW * ratio));
    height = Math.max(1, Math.round(sourceH * ratio));
  }

  const handle = createCanvasHandle(width, height);
  handle.ctx.imageSmoothingQuality = "high";
  handle.ctx.drawImage(img as CanvasImageSource, 0, 0, width, height);
  const out = await handle.toBlob(opts.format, opts.quality);
  handle.free();
  return out;
}

export type CropRect = { x: number; y: number; width: number; height: number };

export async function cropImage(
  blob: Blob,
  rect: CropRect,
  format: ImageFormat,
  quality: number,
): Promise<Blob> {
  const img = await loadImage(blob);
  const x = Math.max(0, Math.round(rect.x));
  const y = Math.max(0, Math.round(rect.y));
  const width = Math.min(Math.round(rect.width), img.width - x);
  const height = Math.min(Math.round(rect.height), img.height - y);
  if (width < 1 || height < 1) throw new Error("Crop area is outside the image.");

  const handle = createCanvasHandle(width, height);
  handle.ctx.drawImage(img as CanvasImageSource, x, y, width, height, 0, 0, width, height);
  const out = await handle.toBlob(format, quality);
  handle.free();
  return out;
}

export type RotateOptions = {
  /** 0, 90, 180, 270 degrees clockwise */
  degrees: 0 | 90 | 180 | 270;
  flipX: boolean;
  flipY: boolean;
  format: ImageFormat;
  quality: number;
};

export async function rotateFlipImage(blob: Blob, opts: RotateOptions): Promise<Blob> {
  const img = await loadImage(blob);
  const swap = opts.degrees === 90 || opts.degrees === 270;
  const width = swap ? img.height : img.width;
  const height = swap ? img.width : img.height;

  const handle = createCanvasHandle(width, height);
  const ctx = handle.ctx;
  ctx.translate(width / 2, height / 2);
  ctx.rotate((opts.degrees * Math.PI) / 180);
  ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
  ctx.drawImage(img as CanvasImageSource, -img.width / 2, -img.height / 2);

  const out = await handle.toBlob(opts.format, opts.quality);
  handle.free();
  return out;
}

export type ImageWatermarkOptions = {
  text: string;
  opacity: number;
  fontSize: number;
  color: { r: number; g: number; b: number };
  /** 0..1 of the shorter side, 0 = centre */
  x: number;
  y: number;
  angle: number;
  tile: boolean;
};

export async function watermarkImage(
  blob: Blob,
  opts: ImageWatermarkOptions,
): Promise<Blob> {
  const img = await loadImage(blob);
  const width = img.width;
  const height = img.height;
  const handle = createCanvasHandle(width, height);
  const ctx = handle.ctx;
  ctx.drawImage(img as CanvasImageSource, 0, 0);

  const size = Math.max(8, opts.fontSize);
  const family = "system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.font = `600 ${size}px ${family}`;
  ctx.fillStyle = `rgba(${opts.color.r}, ${opts.color.g}, ${opts.color.b}, ${opts.opacity})`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.rotate((opts.angle * Math.PI) / 180);

  if (opts.tile) {
    const textWidth = ctx.measureText(opts.text).width;
    const stepX = Math.max(textWidth + size, size * 4);
    const stepY = Math.max(size * 5, 60);
    const diagonal = Math.hypot(width, height);
    for (let y = -diagonal; y < diagonal; y += stepY) {
      for (let x = -diagonal; x < diagonal; x += stepX) {
        ctx.fillText(opts.text, x, y);
      }
    }
  } else {
    ctx.fillText(opts.text, width * opts.x, height * opts.y);
  }

  const format: ImageFormat =
    blob.type === "image/jpeg" ? "image/jpeg" : blob.type === "image/webp" ? "image/webp" : "image/png";
  const out = await handle.toBlob(format, 0.95);
  handle.free();
  return out;
}

export type CollageOptions = {
  columns: number;
  gap: number;
  background: string;
  cellSize: number;
  format: ImageFormat;
  quality: number;
};

/** Draw images into a grid, each contained (letterboxed) in its cell. */
export async function createCollage(blobs: Blob[], opts: CollageOptions): Promise<Blob> {
  if (blobs.length === 0) throw new Error("Add at least one image.");
  const columns = Math.max(1, Math.min(opts.columns, blobs.length));
  const rows = Math.ceil(blobs.length / columns);
  const cell = Math.max(32, opts.cellSize);
  const gap = Math.max(0, opts.gap);
  const width = columns * cell + (columns + 1) * gap;
  const height = rows * cell + (rows + 1) * gap;

  const handle = createCanvasHandle(width, height);
  const ctx = handle.ctx;
  ctx.fillStyle = opts.background;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";

  for (let i = 0; i < blobs.length; i++) {
    const img = await loadImage(blobs[i]);
    const col = i % columns;
    const row = Math.floor(i / columns);
    const x = gap + col * (cell + gap);
    const y = gap + row * (cell + gap);
    const ratio = Math.min(cell / img.width, cell / img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    ctx.drawImage(
      img as CanvasImageSource,
      x + (cell - w) / 2,
      y + (cell - h) / 2,
      w,
      h,
    );
  }

  const out = await handle.toBlob(opts.format, opts.quality);
  handle.free();
  return out;
}

export type FaviconSize = 16 | 32 | 48 | 64 | 180 | 192 | 512;

/** Square canvas of the requested size, image contained and centred. */
export async function makeFavicon(
  blob: Blob,
  size: FaviconSize,
  background: string | null,
): Promise<Blob> {
  const img = await loadImage(blob);
  const handle = createCanvasHandle(size, size);
  const ctx = handle.ctx;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
  }
  const ratio = Math.min(size / img.width, size / img.height);
  const w = img.width * ratio;
  const h = img.height * ratio;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img as CanvasImageSource, (size - w) / 2, (size - h) / 2, w, h);
  const out = await handle.toBlob("image/png", 1);
  handle.free();
  return out;
}