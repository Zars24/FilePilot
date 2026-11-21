import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const shots = [
  { name: "desktop-light", width: 1440, height: 1000, theme: "light" },
  { name: "desktop-dark", width: 1440, height: 1000, theme: "dark" },
  { name: "tablet-light", width: 768, height: 1024, theme: "light" },
  { name: "mobile-light", width: 375, height: 812, theme: "light" },
  { name: "mobile-dark", width: 375, height: 812, theme: "dark" },
];

for (const shot of shots) {
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto("http://localhost:3000/");
  await page.addInitScript((theme) => localStorage.setItem("filepilot.theme", theme), shot.theme);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `docs/screens/${shot.name}.png`, fullPage: true });
  await context.close();
}

const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
await page.goto("http://localhost:3000/tools/merge-pdf");
await page.waitForLoadState("networkidle");
await page.screenshot({ path: "docs/screens/tool-page.png", fullPage: true });
await context.close();

await browser.close();
console.log("screenshots written to docs/screens/");
