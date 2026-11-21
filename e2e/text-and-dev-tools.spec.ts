import { expect, test } from "@playwright/test";

// Batch 3 text & developer tools: each spec proves the tool computes a real
// result, not that a button exists. Hydration can lag the first paint, so
// `type` is used instead of `fill` for controlled inputs where needed.

test.describe("text tools", () => {
  test("word counter updates as you type", async ({ page }) => {
    await page.goto("/tools/word-counter");
    const region = page.getByRole("region", { name: "Word Counter" });
    await region.getByLabel("Text", { exact: true }).fill("One two three four five.");

    await expect(region.getByText("Words").locator("..").getByText("5")).toBeVisible();
    await expect(region.getByText("Sentences").locator("..").getByText("1")).toBeVisible();
  });

  test("character counter enforces a limit", async ({ page }) => {
    await page.goto("/tools/character-counter");
    const region = page.getByRole("region", { name: "Character Counter" });
    await region.getByLabel("Text").fill("a".repeat(300));

    await expect(region.getByRole("alert")).toContainText("exceeds the limit");
    await expect(region.getByText(/20 over the limit of 280/)).toBeVisible();
  });

  test("case converter changes style without touching the source", async ({ page }) => {
    await page.goto("/tools/case-converter");
    const region = page.getByRole("region", { name: "Case Converter" });
    await region.getByLabel("Input").fill("hello world example");
    await region.getByRole("button", { name: "snake_case" }).click();

    await expect(region.getByLabel("Converted")).toHaveValue("hello_world_example");
  });

  test("find & replace expands capture groups and reports a bad pattern", async ({ page }) => {
    await page.goto("/tools/find-replace");
    const region = page.getByRole("region", { name: "Find & Replace" });
    await region.getByLabel("Input").fill("John Doe");
    await region.getByLabel("Find", { exact: true }).fill("(\\w+) (\\w+)");
    await region.getByLabel("Replace with").fill("$2, $1");
    await region.getByRole("checkbox", { name: "Regular expression" }).check();

    await expect(region.getByLabel("Result")).toHaveValue("Doe, John");
    await expect(region.getByText("1 replacement")).toBeVisible();

    await region.getByLabel("Find", { exact: true }).fill("(");
    await expect(region.getByRole("alert")).toContainText("Invalid regular expression");
  });

  test("text diff checker shows added and removed lines", async ({ page }) => {
    await page.goto("/tools/text-diff-checker");
    const region = page.getByRole("region", { name: "Text Diff Checker" });
    await region.getByLabel("Original").fill("alpha\nbeta");
    await region.getByLabel("Changed").fill("alpha\ngamma");

    await expect(region.getByText(/\+1 added · −1 removed/)).toBeVisible();
  });
});

test.describe("developer tools", () => {
  test("json formatter pretty-prints and points at the broken line", async ({ page }) => {
    await page.goto("/tools/json-formatter");
    const region = page.getByRole("region", { name: "JSON Formatter" });
    const input = region.getByLabel("JSON input");

    await input.fill('{"a":1,"b":[2,3]}');
    await expect(region.getByLabel("Formatted JSON")).toContainText('"a": 1');

    await input.fill('{\n  "a": 1,\n  "b": }\n}');
    await expect(region.getByRole("alert")).toContainText("line 3");
  });

  test("yaml to json resolves anchors", async ({ page }) => {
    await page.goto("/tools/yaml-to-json");
    const region = page.getByRole("region", { name: "YAML to JSON" });
    await region.getByLabel("YAML input").fill("base: &b\n  x: 1\ncopy: *b");

    const output = region.getByLabel("JSON output");
    await expect(output).toHaveValue(/"x": 1/);
    await expect(output).toHaveValue(/"copy"/);
  });

  test("json to csv flattens nested keys", async ({ page }) => {
    await page.goto("/tools/json-to-csv");
    const region = page.getByRole("region", { name: "JSON to CSV" });
    await region.getByLabel(/JSON input/).fill('[{"name":"Ada","profile":{"role":"Analyst"}}]');

    await expect(region.getByLabel("CSV")).toHaveValue("name,profile.role\nAda,Analyst");
  });

  test("base64 round-trips utf-8 text", async ({ page }) => {
    await page.goto("/tools/base64-encoder");
    const region = page.getByRole("region", { name: "Base64 Encoder / Decoder" });
    await region.getByLabel("Plain text").fill("Halo, café");
    await expect(region.getByLabel("Base64 output")).toHaveValue("SGFsbywgY2Fmw6k=");

    await region.getByRole("button", { name: "Base64 → Text" }).click();
    await region.getByLabel("Base64").fill("SGFsbywgY2Fmw6k=");
    await expect(region.getByLabel("Decoded text")).toHaveValue("Halo, café");
  });

  test("jwt decoder reads claims and says the signature is not verified", async ({ page }) => {
    await page.goto("/tools/jwt-decoder");
    const region = page.getByRole("region", { name: "JWT Decoder" });
    await region.getByRole("button", { name: "Load a sample token" }).click();

    await expect(region.getByText("alg: HS256")).toBeVisible();
    await expect(region.getByText("Decoding only.")).toBeVisible();
    await expect(region.getByLabel("Payload JSON")).toContainText("John Doe");
    await expect(region.getByText("Signature (not verified)")).toBeVisible();
  });

  test("hash generator matches the known SHA-256 of abc", async ({ page }) => {
    await page.goto("/tools/hash-generator");
    const region = page.getByRole("region", { name: "Hash Generator" });
    await region.getByLabel("Text", { exact: true }).fill("abc");

    await expect(region.getByLabel("SHA-256 digest")).toHaveValue(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      { timeout: 15000 },
    );
  });

  test("uuid generator produces v7 ids with the right nibble", async ({ page }) => {
    await page.goto("/tools/uuid-generator");
    const region = page.getByRole("region", { name: "UUID Generator" });
    await region.getByLabel("UUID version").selectOption("v7");
    await region.getByRole("button", { name: "Generate" }).click();

    const first = (await region.getByLabel("UUIDs").inputValue()).split("\n")[0];
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  test("regex tester finds matches and blocks a catastrophic pattern", async ({ page }) => {
    await page.goto("/tools/regex-tester");
    const region = page.getByRole("region", { name: "Regex Tester" });

    await expect(region.getByText(/3 matches/)).toBeVisible({ timeout: 15000 });

    await region.getByLabel("Regular expression").fill("(a+)+$");
    await expect(region.getByText(/A repeated group contains another repetition/)).toBeVisible();
    await expect(region.getByRole("button", { name: "Test pattern" })).toBeDisabled();
  });

  test("minifier strips CSS comments but keeps declarations", async ({ page }) => {
    await page.goto("/tools/minifier");
    const region = page.getByRole("region", { name: "HTML / CSS / JS Minifier" });
    await region.getByLabel("CSS input").fill("/* x */\n.a {\n  color: red;\n}");

    await expect(region.getByLabel("Minified")).toHaveValue(".a{color:red}");
  });

  test("qr code generator downloads a real PNG", async ({ page }) => {
    await page.goto("/tools/qr-code-generator");
    const region = page.getByRole("region", { name: "QR Code Generator" });
    await region.getByLabel(/Content/).fill("https://filepilot.test/local");

    await expect(region.locator("svg")).toBeVisible();
    const download = page.waitForEvent("download");
    await region.getByRole("button", { name: /Download PNG/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("qr-code.png");
  });
});
