import { expect, test } from "@playwright/test";

// Landing workspace smoke: shell, hero, catalog and tool pages.
test.describe("workspace", () => {
  test("renders the shell and all seven tools", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "One workspace. Countless everyday tasks.",
    );

    const catalog = page.locator("#tools");
    for (const title of [
      "Merge PDF",
      "Split PDF",
      "Organize PDF",
      "Images to PDF",
      "PDF to Images",
      "Compress Image",
      "Convert Image",
      "Rotate PDF",
      "Watermark PDF",
      "Add Page Numbers",
      "Extract Images from PDF",
      "Extract Text from PDF",
      "PDF Metadata Editor",
      "Resize Image",
      "Crop Image",
      "Rotate & Flip Image",
      "Image Watermark",
      "Image Color Picker",
      "Image to Base64",
      "Base64 to Image",
      "Create Image Collage",
      "Favicon Generator",
      "Word to PDF",
      "Excel to PDF",
      "PowerPoint to PDF",
      "PDF to Word",
      "CSV to Excel",
      "Excel to CSV",
      "Markdown to PDF",
      "Markdown to HTML",
      "CSV Viewer",
      "Document Merger",
      "Text Comparison",
      "Academic Document Formatter",
      "Word Counter",
      "Character Counter",
      "Case Converter",
      "Remove Duplicate Lines",
      "Text Sorter",
      "Find & Replace",
      "Text Diff Checker",
      "Lorem Ipsum Generator",
      "Markdown Editor",
      "HTML Formatter",
      "Text Cleaner",
      "JSON Formatter",
      "XML Formatter",
      "YAML to JSON",
      "JSON to CSV",
      "Base64 Encoder / Decoder",
      "URL Encoder / Decoder",
      "JWT Decoder",
      "UUID Generator",
      "Hash Generator",
      "SQL Formatter",
      "Regex Tester",
      "HTML / CSS / JS Minifier",
      "QR Code Generator",
    ]) {
      await expect(catalog.getByRole("link", { name: new RegExp(title) })).toBeVisible();
    }
  });

  test("search filters the catalog", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("searchbox", { name: "Search tools" });
    const catalog = page.locator("#tools");

    await search.click();
    await page.keyboard.type("merge", { delay: 30 });
    await expect(catalog.getByRole("link", { name: /Split PDF/ })).toHaveCount(0, { timeout: 15000 });

    await search.fill("zzzz");
    await expect(page.getByText("No tools match your search.")).toBeVisible();

    await search.fill("");
    await expect(catalog.getByRole("link", { name: /Split PDF/ })).toBeVisible();
  });

  test("category tabs filter by PDF and Image", async ({ page }) => {
    await page.goto("/");
    const catalog = page.locator("#tools");

    await page.getByRole("button", { name: /^Image tools/ }).click();
    await expect(page.getByRole("button", { name: /^Image tools/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(catalog.getByRole("link", { name: /Compress Image/ })).toBeVisible();
    await expect(catalog.getByRole("link", { name: /Merge PDF/ })).toHaveCount(0);

    await page.getByRole("button", { name: /^All tools/ }).click();
    await expect(catalog.getByRole("link", { name: /Merge PDF/ })).toBeVisible();
  });

  test("theme toggle switches and persists", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    await page.getByRole("button", { name: /Switch theme/ }).click();
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("language switcher translates and persists", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("combobox", { name: "Language" }).selectOption("id");

    await expect(page.locator("html")).toHaveAttribute("lang", "id");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Satu ruang kerja. Segudang tugas harian.",
    );

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "id");
  });

  test("mobile navigation opens and closes", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const toggle = page.getByRole("button", { name: "Menu" });
    await toggle.click();
    await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(page.locator("#mobile-nav")).toBeVisible();

    await page.locator("#mobile-nav").getByRole("link", { name: "PDF" }).click();
    await expect(page.locator("#mobile-nav")).toBeHidden();
  });

  test("tool page shows dropzone and run button", async ({ page }) => {
    await page.goto("/tools/merge-pdf");
    const article = page.getByRole("region", { name: "Merge PDF" });
    await expect(article.getByRole("button", { name: /Drop files here/ })).toBeVisible();
    await expect(article.getByRole("heading", { level: 1 })).toHaveText("Merge PDF");
  });

  test("every tool route exists", async ({ page }) => {
    const slugs = [
      "merge-pdf",
      "split-pdf",
      "organize-pdf",
      "images-to-pdf",
      "pdf-to-images",
      "compress-image",
      "convert-image",
      "rotate-pdf",
      "watermark-pdf",
      "page-numbers",
      "extract-images",
      "extract-text",
      "pdf-metadata",
      "resize-image",
      "crop-image",
      "rotate-image",
      "watermark-image",
      "color-picker",
      "image-to-base64",
      "base64-to-image",
      "collage",
      "favicon",
      "word-to-pdf",
      "excel-to-pdf",
      "powerpoint-to-pdf",
      "pdf-to-word",
      "csv-to-excel",
      "excel-to-csv",
      "markdown-to-pdf",
      "markdown-to-html",
      "csv-viewer",
      "document-merger",
      "text-comparison",
      "academic-formatter",
      "word-counter",
      "character-counter",
      "case-converter",
      "remove-duplicate-lines",
      "text-sorter",
      "find-replace",
      "text-diff-checker",
      "lorem-ipsum",
      "markdown-editor",
      "html-formatter",
      "text-cleaner",
      "json-formatter",
      "xml-formatter",
      "yaml-to-json",
      "json-to-csv",
      "base64-encoder",
      "url-encoder",
      "jwt-decoder",
      "uuid-generator",
      "hash-generator",
      "sql-formatter",
      "regex-tester",
      "minifier",
      "qr-code-generator",
    ];
    for (const slug of slugs) {
      const response = await page.goto(`/tools/${slug}`);
      expect(response?.status()).toBe(200);
    }
  });
});
