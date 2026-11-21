import { expect, test } from "@playwright/test";

// Static export check: the PDF.js worker and companion assets are served
// same-origin from the build output (blueprint §6.2), never a CDN.
test("pdfjs worker and assets are same-origin", async ({ page }) => {
  await page.goto("/");

  const version = await (await page.request.get("/pdfjs/VERSION")).text();
  expect(version.trim()).toMatch(/^\d+\.\d+\.\d+$/);

  const worker = await page.request.get(`/pdfjs/pdf.worker.${version.trim()}.min.mjs`);
  expect(worker.status()).toBe(200);
  expect(worker.headers()["content-type"]).toContain("javascript");

  const cmap = await page.request.get("/pdfjs/cmaps/Adobe-Japan1-0.bcmap");
  expect(cmap.status()).toBe(200);

  const font = await page.request.get("/pdfjs/standard_fonts/FoxitSans.pfb");
  expect([200, 404]).toContain(font.status());
});
