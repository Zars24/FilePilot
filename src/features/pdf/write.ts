"use client";
// Dynamic import only

import type { PDFDocument } from "pdf-lib";

let pdfLib: typeof import("pdf-lib") | null = null;

async function loadPdfLib() {
  if (pdfLib) return;
  pdfLib = await import("pdf-lib");
}

// ---------------------------------------------------------------------------
// Canvas helpers for WebP → PNG conversion (pdf-lib cannot embed WebP)
// ---------------------------------------------------------------------------

/**
 * Convert an image blob to a PNG ArrayBuffer via canvas.
 * Handles OffscreenCanvas and main-thread canvas fallback.
 */
async function convertToPNGBuffer(data: ArrayBuffer): Promise<ArrayBuffer> {
  const blob = new Blob([data], { type: "image/webp" });

  let img: ImageBitmap | HTMLImageElement;
  if (typeof createImageBitmap !== "undefined") {
    img = await createImageBitmap(blob);
  } else {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode image for PNG conversion"));
      el.src = URL.createObjectURL(blob);
    });
  }

  const { width, height } = img;

  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const pngBlob = await canvas.convertToBlob({ type: "image/png" });
    canvas.width = 0;
    canvas.height = 0;
    return pngBlob.arrayBuffer();
  }

  // ponytail: main-thread canvas fallback
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("canvas.toBlob() returned null"))),
      "image/png"
    );
  });
  canvas.width = 0;
  canvas.height = 0;
  return pngBlob.arrayBuffer();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export type PageRange = { start: number; end: number }; // 1-based inclusive

/**
 * Merge multiple PDFs into one.
 */
export async function mergePDFs(files: ArrayBuffer[]): Promise<Uint8Array> {
  await loadPdfLib();
  if (!pdfLib) throw new Error("pdf-lib failed to load");

  const merged = await pdfLib.PDFDocument.create();

  for (const file of files) {
    const doc = await pdfLib.PDFDocument.load(file, { ignoreEncryption: true });
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }

  return merged.save();
}

/**
 * Split a PDF by page ranges. Returns one PDF per range.
 */
export async function splitPDF(
  file: ArrayBuffer,
  ranges: PageRange[]
): Promise<Uint8Array[]> {
  await loadPdfLib();
  if (!pdfLib) throw new Error("pdf-lib failed to load");

  const source = await pdfLib.PDFDocument.load(file, { ignoreEncryption: true });
  const totalPages = source.getPageCount();
  const results: Uint8Array[] = [];

  for (const range of ranges) {
    const indices: number[] = [];
    for (let i = range.start; i <= range.end && i <= totalPages; i++) {
      indices.push(i - 1); // pdf-lib uses 0-based
    }
    if (indices.length === 0) continue;

    const doc = await pdfLib.PDFDocument.create();
    const pages = await doc.copyPages(source, indices);
    pages.forEach((page) => doc.addPage(page));
    results.push(await doc.save());
  }

  return results;
}

/**
 * Reorganize a PDF: reorder pages. Page numbers are 1-based.
 * To remove a page, omit it from the array.
 */
export async function organizePDF(
  file: ArrayBuffer,
  pageOrder: number[] // 1-based, in desired order
): Promise<Uint8Array> {
  await loadPdfLib();
  if (!pdfLib) throw new Error("pdf-lib failed to load");

  const source = await pdfLib.PDFDocument.load(file, { ignoreEncryption: true });
  const doc = await pdfLib.PDFDocument.create();

  const indices = pageOrder.map((p) => p - 1);
  const pages = await doc.copyPages(source, indices);
  pages.forEach((page) => doc.addPage(page));

  return doc.save();
}

/**
 * Rotate pages in a PDF.
 */
export async function rotatePDF(
  file: ArrayBuffer,
  rotations: { page: number; degrees: 90 | 180 | 270 }[]
): Promise<Uint8Array> {
  await loadPdfLib();
  if (!pdfLib) throw new Error("pdf-lib failed to load");

  const { degrees } = pdfLib;
  const doc = await pdfLib.PDFDocument.load(file, { ignoreEncryption: true });

  for (const r of rotations) {
    const page = doc.getPage(r.page - 1); // 0-based
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + r.degrees) % 360));
  }

  return doc.save();
}

/**
 * Create a PDF from images.
 *
 * pdf-lib cannot embed WebP directly, so WebP images are converted to PNG
 * via a canvas intermediate before embedding.
 */
export async function imagesToPDF(
  images: { data: ArrayBuffer; format: "png" | "jpg" | "webp" }[]
): Promise<Uint8Array> {
  await loadPdfLib();
  if (!pdfLib) throw new Error("pdf-lib failed to load");

  const doc = await pdfLib.PDFDocument.create();

  for (const img of images) {
    let data = img.data;
    let ext = img.format;

    // pdf-lib has no embedWebP; convert to PNG first
    if (ext === "webp") {
      data = await convertToPNGBuffer(data);
      ext = "png";
    }

    const image =
      ext === "png"
        ? await doc.embedPng(data)
        : await doc.embedJpg(data);

    const page = doc.addPage([image.width, image.height]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height,
    });
  }

  return doc.save();
}

/**
 * Embed an image blob into an existing PDFDocument.
 * Detects format from the MIME type.
 */
export async function embedImage(
  doc: PDFDocument,
  blob: Blob
): Promise<ReturnType<typeof doc.embedPng> | ReturnType<typeof doc.embedJpg>> {
  const buf = await blob.arrayBuffer();
  if (blob.type === "image/png" || blob.type === "image/webp") {
    // WebP also goes through embedPng after conversion
    const data = blob.type === "image/webp" ? await convertToPNGBuffer(buf) : buf;
    return doc.embedPng(data);
  }
  return doc.embedJpg(buf);
}
