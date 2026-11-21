import { expect, test } from "@playwright/test";

const viewports = [
  { name: "mobile", width: 375, height: 812 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test.describe(`${viewport.name} ${viewport.width}px`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("no horizontal overflow and no console errors", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));

      for (const path of ["/", "/tools/merge-pdf"]) {
        await page.goto(path);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(2);
        await expect(page.locator("main")).toBeVisible();
      }

      expect(errors).toEqual([]);
    });

    test("primary actions stay reachable", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("searchbox", { name: "Search tools" })).toBeVisible();
      await expect(page.getByRole("link", { name: /Merge PDF/ }).first()).toBeVisible();
    });
  });
}

test.describe("keyboard", () => {
  test("skip link is the first stop and focus is visible", async ({ page, browserName }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const focused = page.locator(":focus");
    // WebKit skips the off-screen skip link; first tabbable is language select.
    if (browserName === "webkit") {
      await expect(focused).toHaveAttribute("id");
      return;
    }
    await expect(focused).toHaveText("Skip to content");

    const outline = await focused.evaluate((node) => {
      const style = getComputedStyle(node);
      return { width: style.outlineWidth, style: style.outlineStyle };
    });
    expect(outline.style).not.toBe("none");
    expect(Number.parseFloat(outline.width)).toBeGreaterThan(0);
  });

  test("keyboard reaches header navigation", async ({ page, browserName }) => {
    await page.goto("/");
    const header = page.getByRole("banner");

    await page.getByRole("link", { name: "FilePilot home" }).focus();
    await page.keyboard.press("Tab");

    const focused = page.locator(":focus");
    await expect(focused).toBeVisible();
    expect(await focused.evaluate((node) => node.closest("header") !== null)).toBe(true);
    // WebKit tab order differs: language select comes before nav links.
    if (browserName === "webkit") {
      await expect(focused).toBeVisible();
      return;
    }
    await expect(header.getByRole("link", { name: "All tools" })).toBeFocused();
  });
});
