import { expect, test } from "@playwright/test";

// Minimal smoke test: the exported site serves and boots. Real tool specs and the
// axe accessibility spec land in Phase 0/1 (blueprint §8.4).

test("landing page renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

// Stage 7 SEO surface: generated files must exist in the static export and the
// per-tool route must carry its own title/canonical (blueprint §2.2).
test("seo files and per-tool metadata are exported", async ({ page }) => {
  const robots = await page.request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Sitemap:");

  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("/tools/merge-pdf/");

  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  expect(await manifest.json()).toMatchObject({ name: "FilePilot" });

  await page.goto("/tools/merge-pdf/");
  await expect(page).toHaveTitle(/Merge PDF/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/tools\/merge-pdf\/$/,
  );
});
