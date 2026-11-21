"use client";
// Never imported at top level - always dynamic import()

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

export type RenderOptions = {
  pageNum: number;
  scale?: number;
  format?: "image/png" | "image/jpeg";
  quality?: number;
};

/**
 * Render a single PDF page to an image blob.
 * Uses DOM canvas (simplest, works everywhere).
 * enableScripting is off by default in pdfjs 6.x annotation-layer builder;
 * CVE-2026-16633 is at the annotation layer, not canvas rendering.
 */
export async function renderPageToBlob(
  data: ArrayBuffer,
  options: RenderOptions,
): Promise<Blob> {
  await loadPdfjs();
  if (!pdfjs) throw new Error("PDF.js failed to load");

  const loadingTask = pdfjs.getDocument({
    // pdf.js transfers the buffer to its worker, which detaches the caller's
    // ArrayBuffer. Copy so multi-step flows (page count → render → save) keep
    // working on the same source bytes.
    data: data.slice(0),
    useSystemFonts: true,
    enableXfa: false,
  });
  const doc = await loadingTask.promise;

  try {
    const page = await doc.getPage(options.pageNum);
    const scale = options.scale ?? 1.5;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;

    await page.render({ canvas, viewport, canvasContext: ctx }).promise;

    const format = options.format ?? "image/png";
    const quality = options.quality ?? 0.92;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("toBlob returned null"))),
        format,
        quality,
      );
    });

    canvas.width = 0;
    canvas.height = 0;
    return blob;
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Get total page count of a PDF.
 */
export async function getPageCount(data: ArrayBuffer): Promise<number> {
  await loadPdfjs();
  if (!pdfjs) throw new Error("PDF.js failed to load");

  const loadingTask = pdfjs.getDocument({
    // See renderPageToBlob: copy so the caller's buffer stays usable.
    data: data.slice(0),
    useSystemFonts: true,
    enableXfa: false,
  });
  const doc = await loadingTask.promise;
  const count = doc.numPages;
  await loadingTask.destroy();
  return count;
}

/**
 * Render a thumbnail (small) of a PDF page.
 */
export async function renderThumbnail(
  data: ArrayBuffer,
  pageNum: number,
): Promise<Blob> {
  return renderPageToBlob(data, { pageNum, scale: 0.5, format: "image/png" });
}
