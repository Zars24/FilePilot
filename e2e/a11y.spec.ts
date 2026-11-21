import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page, exclude: string[] = []) {
  // Let reveal observers and web fonts settle before scanning.
  await page.waitForLoadState("networkidle");
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  for (const selector of exclude) builder = builder.exclude(selector);
  const results = await builder.analyze();

  // Flatten to a readable message so a failure names the rule and the element
  // instead of just "color-contrast".
  return results.violations.map((violation) => ({
    id: violation.id,
    nodes: violation.nodes.map((node) => ({
      target: node.target.join(" "),
      summary: node.failureSummary,
    })),
  }));
}

test("axe: no violations on the workspace", async ({ page }) => {
  await page.goto("/");
  expect(await violations(page)).toEqual([]);
});

test("axe: no violations on a tool page", async ({ page }) => {
  await page.goto("/tools/merge-pdf");
  expect(await violations(page)).toEqual([]);
});

test("axe: no violations in dark theme", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Switch theme/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await violations(page)).toEqual([]);
});

test("axe: no violations in Indonesian", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: "Language" }).selectOption("id");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  expect(await violations(page)).toEqual([]);
});

test("axe: no violations on the document tool pages", async ({ page }) => {
  for (const slug of ["academic-formatter", "csv-viewer", "text-comparison", "document-merger"]) {
    await page.goto(`/tools/${slug}`);
    expect(await violations(page), slug).toEqual([]);
  }
});

// One test per tool page: axe opens its own page per run, and batching a dozen
// scans in one test hit the test timeout on slower browser projects.
for (const slug of [
  "word-counter",
  "character-counter",
  "case-converter",
  "text-sorter",
  "find-replace",
  "text-diff-checker",
  "markdown-editor",
  "text-cleaner",
  "json-formatter",
  "regex-tester",
  "jwt-decoder",
  "qr-code-generator",
]) {
  test(`axe: no violations on /tools/${slug}`, async ({ page }) => {
    await page.goto(`/tools/${slug}`);
    // The Markdown preview is a sandboxed srcdoc iframe; axe cannot reach into it.
    const exclude = slug === "markdown-editor" ? ["iframe"] : [];
    expect(await violations(page, exclude), slug).toEqual([]);
  });
}
