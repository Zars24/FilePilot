"use client";
// Image compression / conversion using Canvas API.
// No top-level imports — pure browser API usage.

export type ImageFormat = "image/png" | "image/jpeg" | "image/webp";

// ---------------------------------------------------------------------------
// Canvas abstraction (OffscreenCanvas preferred, DOM canvas fallback)
// ---------------------------------------------------------------------------

type CanvasHandle = {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  toBlob(type: string, quality: number): Promise<Blob>;
  free(): void;
};

export function createCanvasHandle(width: number, height: number): CanvasHandle {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d")!;
    return {
      ctx,
      toBlob: (type, quality) => canvas.convertToBlob({ type, quality }),
      free: () => {
        canvas.width = 0;
        canvas.height = 0;
      },
    };
  }

  // ponytail: main-thread canvas fallback (Safari)
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  return {
    ctx,
    toBlob: (type, quality) =>
      new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("canvas.toBlob() returned null"))),
          type,
          quality
        );
      }),
    free: () => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

// ---------------------------------------------------------------------------
// Image loading (createImageBitmap preferred, Image fallback)
// ---------------------------------------------------------------------------

/**
 * Load an image from a Blob using createImageBitmap (preferred) or Image fallback.
 */
export async function loadImage(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap !== "undefined") {
    try {
      return await createImageBitmap(blob);
    } catch {
      // fall through to Image fallback
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = URL.createObjectURL(blob);
  });
}

function getImageDimensions(
  img: ImageBitmap | HTMLImageElement
): { width: number; height: number } {
  return { width: img.width, height: img.height };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Compress an image by re-encoding at a specific quality.
 * Optionally resizes to max dimensions.
 */
export async function compressImage(
  blob: Blob,
  quality: number,
  options?: { maxWidth?: number; maxHeight?: number }
): Promise<Blob> {
  const img = await loadImage(blob);
  const { width, height } = getImageDimensions(img);

  let targetWidth = width;
  let targetHeight = height;

  if (options?.maxWidth && width > options.maxWidth) {
    targetWidth = options.maxWidth;
    targetHeight = Math.round((height / width) * targetWidth);
  }
  if (options?.maxHeight && targetHeight > options.maxHeight) {
    targetHeight = options.maxHeight;
    targetWidth = Math.round((width / height) * targetHeight);
  }

  const handle = createCanvasHandle(targetWidth, targetHeight);
  handle.ctx.drawImage(img as CanvasImageSource, 0, 0, targetWidth, targetHeight);

  const format = blob.type === "image/png" ? "image/png" : "image/jpeg";
  const result = await handle.toBlob(format, quality);
  handle.free();
  return result;
}

/**
 * Convert an image to a different format.
 */
export async function convertImage(
  blob: Blob,
  targetMime: ImageFormat,
  quality?: number
): Promise<Blob> {
  const img = await loadImage(blob);
  const { width, height } = getImageDimensions(img);

  const handle = createCanvasHandle(width, height);
  handle.ctx.drawImage(img as CanvasImageSource, 0, 0);

  const result = await handle.toBlob(targetMime, quality ?? 0.92);
  handle.free();
  return result;
}

/**
 * Convert any image to a PNG ArrayBuffer (for pdf-lib embedding).
 */
export async function convertToPNGBuffer(blob: Blob): Promise<ArrayBuffer> {
  const img = await loadImage(blob);
  const { width, height } = getImageDimensions(img);

  const handle = createCanvasHandle(width, height);
  handle.ctx.drawImage(img as CanvasImageSource, 0, 0);

  const pngBlob = await handle.toBlob("image/png", 0.92);
  handle.free();
  return pngBlob.arrayBuffer();
}
