import { expect, test, type Page } from "@playwright/test";
import { zipSync } from "fflate";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Batch 2 document tools: every conversion must produce a real file and keep
// the source text. Fixtures are generated here so the repo carries no binaries.

// Per-worker directory: parallel projects must not overwrite each other's files.
// Each Playwright worker gets its own module instance, so a module-level path is safe.
let dir = "";
const enc = (s: string) => new TextEncoder().encode(s);
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const files: Record<string, string> = {};

test.beforeAll(async ({}, testInfo) => {
  dir = join(tmpdir(), `filepilot-e2e-docs-${testInfo.project.name}-${testInfo.workerIndex}`);
  mkdirSync(dir, { recursive: true });
  const write = (name: string, data: string | Uint8Array) => {
    const path = join(dir, name);
    writeFileSync(path, data);
    files[name] = path;
  };

  write(
    "sample.docx",
    zipSync({
      "[Content_Types].xml": enc(
        `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
      ),
      "_rels/.rels": enc(
        `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`,
      ),
      "word/_rels/document.xml.rels": enc(
        `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
      ),
      "word/styles.xml": enc(
        `${XML}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`,
      ),
      "word/document.xml": enc(
        `${XML}<w:document xmlns:w="${W}"><w:body>` +
          `<w:p><w:r><w:t>BAB I</w:t></w:r></w:p>` +
          `<w:p><w:r><w:t>PENDAHULUAN</w:t></w:r></w:p>` +
          `<w:p><w:r><w:t>Paragraf pertama dengan sitasi (Santoso, 2020).</w:t></w:r></w:p>` +
          `<w:p><w:r><w:t>1.1 Latar Belakang</w:t></w:r></w:p>` +
          `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/></w:tblGrid>` +
          `<w:tr><w:tc><w:p><w:r><w:t>Kolom A</w:t></w:r></w:p></w:tc></w:tr></w:tbl>` +
          `<w:p><w:r><w:t>DAFTAR PUSTAKA</w:t></w:r></w:p>` +
          `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720"/></w:sectPr>` +
          `</w:body></w:document>`,
      ),
    }),
  );

  write(
    "sample.xlsx",
    zipSync({
      "[Content_Types].xml": enc(
        `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
      ),
      "_rels/.rels": enc(
        `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
      "xl/_rels/workbook.xml.rels": enc(
        `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
      ),
      "xl/workbook.xml": enc(
        `${XML}<workbook xmlns="${S}" xmlns:r="${R}"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
      "xl/worksheets/sheet1.xml": enc(
        `${XML}<worksheet xmlns="${S}"><sheetData>` +
          `<row r="1"><c r="A1" t="inlineStr"><is><t>Nama</t></is></c><c r="B1" t="inlineStr"><is><t>Nilai</t></is></c></row>` +
          `<row r="2"><c r="A2" t="inlineStr"><is><t>Ani</t></is></c><c r="B2"><v>88</v></c></row>` +
          `</sheetData></worksheet>`,
      ),
    }),
  );

  write(
    "sample.pptx",
    zipSync({
      "[Content_Types].xml": enc(
        `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`,
      ),
      "_rels/.rels": enc(
        `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="ppt/presentation.xml"/></Relationships>`,
      ),
      "ppt/_rels/presentation.xml.rels": enc(
        `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="${R}/slide" Target="slides/slide1.xml"/></Relationships>`,
      ),
      "ppt/presentation.xml": enc(
        `${XML}<p:presentation xmlns:p="${P}" xmlns:r="${R}"><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst></p:presentation>`,
      ),
      "ppt/slides/slide1.xml": enc(
        `${XML}<p:sld xmlns:p="${P}" xmlns:a="${A}"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Judul Slide</a:t></a:r></a:p><a:p><a:r><a:t>Poin pertama</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
      ),
    }),
  );

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage([595, 842]).drawText("PDF source paragraph.", { x: 60, y: 760, size: 12, font });
  write("sample.pdf", await pdf.save());

  write("sample.csv", "nama;nilai;kota\nAni;88;Bandung\nBudi;92;Surabaya\n");
  write("left.txt", "alpha\nbeta\ngamma\n");
  write("right.txt", "alpha\nBETA\ngamma\ndelta\n");
  write("sample.md", "# Judul Dokumen\n\nParagraf dengan **tebal**.\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n");
});

// Hydration drops file changes made too early, so retry until `ready` holds.
async function pick(page: Page, names: string[], ready: () => Promise<boolean>) {
  const picks = names.map((n) => files[n]);
  for (let attempt = 0; attempt < 10; attempt++) {
    await page.locator('input[type="file"]').setInputFiles(picks);
    await page.waitForTimeout(250);
    if (await ready()) return;
  }
}

async function convert(page: Page, slug: string, names: string[], run = /^Run$/) {
  await page.goto(`/tools/${slug}/`);
  const button = page.getByRole("button", { name: run });
  await pick(page, names, () => button.isVisible());
  await button.click();
  const download = page.getByRole("button", { name: /^Download / }).first();
  await download.waitFor({ timeout: 45000 });
  const [event] = await Promise.all([page.waitForEvent("download"), download.click()]);
  const path = join(dir, await event.suggestedFilename());
  await event.saveAs(path);
  expect(path).toMatch(/\.(pdf|docx|xlsx|csv|html)$/);
  return path;
}

test("word, excel and powerpoint become PDFs with their text", async ({ page }) => {
  for (const [slug, fixture] of [
    ["word-to-pdf", "sample.docx"],
    ["excel-to-pdf", "sample.xlsx"],
    ["powerpoint-to-pdf", "sample.pptx"],
  ] as const) {
    const path = await convert(page, slug, [fixture]);
    const { readFileSync } = await import("node:fs");
    expect(readFileSync(path).subarray(0, 5).toString()).toBe("%PDF-");
  }
});

test("word to PDF keeps heading and table text in the PDF", async ({ page }) => {
  const pdf = await convert(page, "word-to-pdf", ["sample.docx"]);
  // Round-trip through the app's own extractor: proves text was drawn.
  await page.goto("/tools/extract-text/");
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByRole("button", { name: /^Run$/ }).click();
  const download = page.getByRole("button", { name: /^Download / }).first();
  await download.waitFor({ timeout: 45000 });
  const [event] = await Promise.all([page.waitForEvent("download"), download.click()]);
  const text = join(dir, await event.suggestedFilename());
  await event.saveAs(text);
  const { readFileSync } = await import("node:fs");
  const extracted = readFileSync(text, "utf8");
  expect(extracted).toContain("PENDAHULUAN");
  expect(extracted).toContain("Kolom A");
});

test("csv and excel round-trip through xlsx", async ({ page }) => {
  const xlsx = await convert(page, "csv-to-excel", ["sample.csv"]);
  const csv = await convert(page, "excel-to-csv", ["sample.xlsx"]);
  const { readFileSync } = await import("node:fs");
  const { unzipSync } = await import("fflate");
  const sheet = new TextDecoder().decode(unzipSync(readFileSync(xlsx))["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain("Bandung");
  const text = readFileSync(csv, "utf8").replace(/^\uFEFF/, "");
  expect(text).toContain("nama,nilai,kota");
  expect(text).toContain("Ani,88,Bandung");
});

test("markdown becomes a self-contained HTML page", async ({ page }) => {
  const html = await convert(page, "markdown-to-html", ["sample.md"]);
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(html, "utf8");
  expect(text.startsWith("<!doctype html>")).toBe(true);
  expect(text).toContain("<h1>Judul Dokumen</h1>");
  expect(text).toContain("<strong>tebal</strong>");
  expect(text).toContain("<table>");
});

test("academic formatter restyles without changing text", async ({ page }) => {
  const path = await convert(page, "academic-formatter", ["sample.docx"], /Format document/);
  const { readFileSync } = await import("node:fs");
  const { unzipSync } = await import("fflate");
  const parts = unzipSync(readFileSync(path));
  const doc = new TextDecoder().decode(parts["word/document.xml"]);
  for (const text of ["PENDAHULUAN", "1.1 Latar Belakang", "Kolom A", "DAFTAR PUSTAKA"]) {
    expect(doc).toContain(text);
  }
  expect(Object.keys(parts)).toEqual(
    expect.arrayContaining(["word/numbering.xml", "word/footer1.xml", "word/settings.xml"]),
  );
  expect(doc).toContain('w:left="2268"'); // 4 cm skripsi margin
  expect(doc).toContain("TOC \\o"); // contents field
  expect(doc).toContain('w:ascii="Times New Roman"');
  // Existing table must survive.
  expect(doc).toContain("<w:tbl>");
});

test("merger and text comparison produce output", async ({ page }) => {
  await page.goto("/tools/document-merger/");
  const runButton = page.getByRole("button", { name: /^Run$/ });
  await pick(page, ["sample.pdf", "sample.docx"], () => runButton.isVisible());
  await runButton.click();
  const download = page.getByRole("button", { name: /^Download / }).first();
  await download.waitFor({ timeout: 45000 });
  const [event] = await Promise.all([page.waitForEvent("download"), download.click()]);
  const path = join(dir, await event.suggestedFilename());
  await event.saveAs(path);
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(path).subarray(0, 5).toString()).toBe("%PDF-");

  await page.goto("/tools/text-comparison/");
  const compare = page.getByRole("button", { name: "Compare" });
  await pick(page, ["left.txt", "right.txt"], () => compare.isVisible());
  await compare.click();
  await expect(page.getByText(/added/)).toBeVisible();
  await expect(page.getByText("delta")).toBeVisible();
});

test("csv viewer shows the table", async ({ page }) => {
  await page.goto("/tools/csv-viewer/");
  const table = page.locator("table");
  await pick(page, ["sample.csv"], () => table.isVisible());
  await expect(table).toBeVisible();
  await expect(table).toContainText("Bandung");
  await expect(table).toContainText("Surabaya");
});