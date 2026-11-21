// PDF → Word: the text layer becomes DOCX paragraphs. No OCR, no layout
// reconstruction; that is stated in the UI rather than guessed at.

import { extractPDFText } from "@/features/pdf/extract";
import type { DocBlock } from "./model";

/** Groups raw page text into paragraph blocks, keeping page boundaries. */
export function blocksFromPdfPages(pages: { pageNumber: number; text: string }[]): DocBlock[] {
  const blocks: DocBlock[] = [];
  pages.forEach((page, index) => {
    if (index > 0) blocks.push({ kind: "pagebreak" });
    const paragraphs = page.text
      .replace(/\r\n?/g, "\n")
      .split(/\n{2,}/)
      .map((chunk) => chunk.replace(/\n/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    for (const text of paragraphs) {
      blocks.push({ kind: "paragraph", text, runs: [{ text }] });
    }
  });
  return blocks;
}

export async function pdfToBlocks(
  data: ArrayBuffer,
  onProgress?: (percent: number) => void,
): Promise<{ blocks: DocBlock[]; pages: number; characters: number }> {
  const pages = await extractPDFText(data, onProgress);
  const characters = pages.reduce((sum, p) => sum + p.text.replace(/\s/g, "").length, 0);
  return { blocks: blocksFromPdfPages(pages), pages: pages.length, characters };
}