"use client";
// Read-only PDF extraction: text per page and embedded raster images.
// pdfjs transfers buffers to its worker, so every entry point copies first.

let pdfjs: typeof import("pdfjs-dist") | null = null;
let loading: Promise<void> | null = null;

async function loadPdfjs() {
  if (pdfjs) return;
  if (loading) return loading;
  loading = (async () => {
    const mod = await import("pdfjs-dist");
    mod.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.6.5.438.min.mjs";
    pdfjs = mod;
  })();
  return loading;
}

async function openDocument(data: ArrayBuffer) {
  await loadPdfjs();
  if (!pdfjs) throw new Error("PDF.js failed to load");
  const task = pdfjs.getDocument({
    data: data.slice(0),
    useSystemFonts: true,
    enableXfa: false,
  });
  const doc = await task.promise;
  return { doc, task };
}

export type ExtractedText = {
  pageNumber: number;
  text: string;
};

/**
 * Extract the text layer of every page. Returns raw page text; layout is
 * approximated by joining items per line with a space and pages with blank lines.
 */
export async function extractPDFText(
  data: ArrayBuffer,
  onProgress?: (percent: number) => void,
): Promise<ExtractedText[]> {
  const { doc, task } = await openDocument(data);
  const pages: ExtractedText[] = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let text = "";
      let lastY: number | null = null;
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = item.transform[5] as number;
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          text += "\n";
        } else if (text && !text.endsWith(" ") && !text.endsWith("\n")) {
          text += " ";
        }
        text += item.str;
        lastY = y;
      }
      pages.push({ pageNumber: i, text: text.replace(/[ \t]+\n/g, "\n").trim() });
      page.cleanup();
      onProgress?.((i / doc.numPages) * 100);
    }
  } finally {
    await task.destroy();
  }
  return pages;
}

export type ExtractedImage = {
  name: string;
  blob: Blob;
  width: number;
  height: number;
};

type ImageDataLike = {
  width: number;
  height: number;
  kind: number;
  data?: Uint8Array | Uint8ClampedArray;
  bitmap?: ImageBitmap;
};

import { toRGBA } from "@/features/pdf/lib/image-data";

/** Encode raw pdf.js image data into a PNG blob. */
async function imageDataToBlob(imgData: ImageDataLike): Promise<Blob | null> {
  if (imgData.bitmap) {
    const canvas = document.createElement("canvas");
    canvas.width = imgData.bitmap.width;
    canvas.height = imgData.bitmap.height;
    canvas.getContext("2d")!.drawImage(imgData.bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    canvas.width = 0;
    canvas.height = 0;
    return blob;
  }

  const rgba = toRGBA(imgData);
  if (!rgba) return null;

  const canvas = document.createElement("canvas");
  canvas.width = imgData.width;
  canvas.height = imgData.height;
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(new ImageData(rgba, imgData.width, imgData.height), 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

/**
 * Extract embedded raster images. Images are deduplicated by object id, and
 * tiny artifacts (mask / alpha helper images under 16px) are skipped.
 */
export async function extractPDFImages(
  data: ArrayBuffer,
  onProgress?: (percent: number) => void,
): Promise<ExtractedImage[]> {
  const { doc, task } = await openDocument(data);
  const mod = await import("pdfjs-dist");
  const results: ExtractedImage[] = [];
  const seen = new Set<string>();

  try {
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const ops = await page.getOperatorList();
      const ids = new Set<string>();

      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i];
        if (fn !== mod.OPS.paintImageXObject && fn !== mod.OPS.paintImageXObjectRepeat) continue;
        const objId = ops.argsArray[i]?.[0] as string | undefined;
        if (objId && !seen.has(objId)) ids.add(objId);
      }

      // Image XObjects resolve during rendering. Render small so extraction stays
      // cheap, then read the already-decoded objects synchronously.
      if (ids.size > 0) {
        const viewport = page.getViewport({ scale: 0.4 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        try {
          await page.render({ canvas, viewport, canvasContext: canvas.getContext("2d")! }).promise;
        } catch {
          // Rendering can fail on exotic pages; still try the object store below.
        }
        canvas.width = 0;
        canvas.height = 0;
      }

      for (const objId of ids) {
        seen.add(objId);
        try {
          const imgData = page.objs.get(objId) as ImageDataLike | undefined;
          if (!imgData) continue;
          if (imgData.width < 16 || imgData.height < 16) continue;

          const blob = await imageDataToBlob(imgData);
          if (!blob) continue;
          const index = results.length + 1;
          results.push({
            name: `image_${String(index).padStart(3, "0")}.png`,
            blob,
            width: imgData.width,
            height: imgData.height,
          });
        } catch {
          // Not resolved or unreadable: skip rather than abort the extraction.
        }
      }

      page.cleanup();
      onProgress?.((pageNum / doc.numPages) * 100);
    }
  } finally {
    await task.destroy();
  }

  return results;
}