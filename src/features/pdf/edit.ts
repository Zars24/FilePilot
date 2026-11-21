"use client";
// PDF editing operations that need pdf-lib: watermark, page numbers, metadata.
// Everything runs in the browser; nothing is uploaded.

let pdfLib: typeof import("pdf-lib") | null = null;

async function loadPdfLib() {
  if (pdfLib) return pdfLib;
  pdfLib = await import("pdf-lib");
  return pdfLib;
}

export type RGBColor = { r: number; g: number; b: number };

export type WatermarkOptions = {
  text: string;
  /** 0..1 */
  opacity: number;
  /** point size on a 612pt-wide page; scales with page width */
  fontSize: number;
  /** rotation in degrees (-90..90), typically -45 */
  angle: number;
  color: RGBColor;
};

/** Draw a diagonal (or straight) text watermark on every page. */
export async function watermarkPDF(
  file: ArrayBuffer,
  opts: WatermarkOptions,
): Promise<Uint8Array> {
  const lib = await loadPdfLib();
  const doc = await lib.PDFDocument.load(file, { ignoreEncryption: true });
  const font = await doc.embedFont(lib.StandardFonts.HelveticaBold);
  const color = lib.rgb(opts.color.r / 255, opts.color.g / 255, opts.color.b / 255);

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.max(6, (opts.fontSize * width) / 612);
    const textWidth = font.widthOfTextAtSize(opts.text, size);
    // Centre the unrotated box so rotation happens around the page centre.
    page.drawText(opts.text, {
      x: width / 2 - textWidth / 2,
      y: height / 2 - size / 2,
      size,
      font,
      color,
      opacity: opts.opacity,
      rotate: lib.degrees(opts.angle),
    });
  }

  return doc.save();
}

export type PageNumberOptions = {
  /** Pattern with {n} and {total}; e.g. "Page {n} of {total}" */
  pattern: string;
  /** First printed number (increase to skip a cover page) */
  start: number;
  /** Skip the first N pages entirely */
  skipFirst: number;
  position: "bottom-center" | "bottom-right" | "bottom-left" | "top-center";
  fontSize: number;
  color: RGBColor;
};

export async function addPageNumbers(
  file: ArrayBuffer,
  opts: PageNumberOptions,
): Promise<Uint8Array> {
  const lib = await loadPdfLib();
  const doc = await lib.PDFDocument.load(file, { ignoreEncryption: true });
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  const color = lib.rgb(opts.color.r / 255, opts.color.g / 255, opts.color.b / 255);
  const pages = doc.getPages();
  const total = pages.length;
  const margin = 28;

  pages.forEach((page, index) => {
    if (index < opts.skipFirst) return;
    const label = opts.pattern
      .replace(/\{n\}/g, String(index - opts.skipFirst + opts.start))
      .replace(/\{total\}/g, String(total));
    const { width, height } = page.getSize();
    const size = opts.fontSize;
    const textWidth = font.widthOfTextAtSize(label, size);
    const isTop = opts.position.startsWith("top");
    const x =
      opts.position.endsWith("right")
        ? width - margin - textWidth
        : opts.position.endsWith("left")
          ? margin
          : width / 2 - textWidth / 2;
    const y = isTop ? height - margin - size : margin;

    page.drawText(label, { x, y, size, font, color });
  });

  return doc.save();
}

export type PDFMetadata = {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
};

function dateString(value: Date | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return "";
  return value.toISOString().slice(0, 10);
}

export async function readPDFMetadata(
  file: ArrayBuffer,
): Promise<PDFMetadata & { creationDate: string; modificationDate: string; pageCount: number }> {
  const lib = await loadPdfLib();
  const doc = await lib.PDFDocument.load(file, { ignoreEncryption: true });
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    creationDate: dateString(doc.getCreationDate()),
    modificationDate: dateString(doc.getModificationDate()),
    pageCount: doc.getPageCount(),
  };
}

export async function writePDFMetadata(
  file: ArrayBuffer,
  meta: PDFMetadata,
): Promise<Uint8Array> {
  const lib = await loadPdfLib();
  const doc = await lib.PDFDocument.load(file, { ignoreEncryption: true });

  // pdf-lib rejects an empty producer/creator, so only touch what the user filled.
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(
    meta.keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
  );
  if (meta.creator) doc.setCreator(meta.creator);
  if (meta.producer) doc.setProducer(meta.producer);
  doc.setModificationDate(new Date());

  return doc.save();
}