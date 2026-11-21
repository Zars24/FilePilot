import { describe, expect, it } from "vitest";
import { countText } from "./count";
import { convertCase, splitWords } from "./case";
import { cleanText, findReplace, removeDuplicateLines, sortLines } from "./lines";
import { generateLorem } from "./lorem";

describe("countText", () => {
  it("counts words, sentences and paragraphs", () => {
    const stats = countText("Hello world. Second sentence!\n\nNew paragraph.");
    expect(stats.words).toBe(6);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
  });

  it("counts an emoji as one character", () => {
    expect(countText("a😀").characters).toBe(2);
  });

  it("is empty-safe", () => {
    expect(countText("").words).toBe(0);
    expect(countText("   ").lines).toBe(0);
  });
});

describe("convertCase", () => {
  it("splits camelCase and snake_case identically", () => {
    expect(splitWords("helloWorld")).toEqual(["hello", "World"]);
    expect(splitWords("hello_world")).toEqual(["hello", "world"]);
  });

  it("converts between programming cases", () => {
    expect(convertCase("hello world example", "camel")).toBe("helloWorldExample");
    expect(convertCase("hello world example", "pascal")).toBe("HelloWorldExample");
    expect(convertCase("helloWorld", "snake")).toBe("hello_world");
    expect(convertCase("hello world", "kebab")).toBe("hello-world");
    expect(convertCase("hello world", "constant")).toBe("HELLO_WORLD");
  });

  it("keeps short words lowercase in title case except at the edges", () => {
    expect(convertCase("the war of the worlds", "title")).toBe("The War of the Worlds");
  });

  it("uppercases the start of each sentence", () => {
    expect(convertCase("one. two. three", "sentence")).toBe("One. Two. Three");
  });
});

describe("line tools", () => {
  it("removes duplicates keeping the first copy", () => {
    expect(removeDuplicateLines("a\nb\na", { ignoreCase: false, trim: true })).toEqual({
      output: "a\nb",
      removed: 1,
    });
  });

  it("can keep the last copy instead", () => {
    expect(removeDuplicateLines("a\nb\na", { ignoreCase: false, trim: true, keepLast: true }).output).toBe("b\na");
  });

  it("ignores case when asked", () => {
    expect(removeDuplicateLines("A\na", { ignoreCase: true, trim: true }).removed).toBe(1);
  });

  it("sorts naturally so item 2 precedes item 10", () => {
    expect(sortLines("item 10\nitem 2", { mode: "natural", ignoreCase: true, unique: false })).toBe(
      "item 2\nitem 10",
    );
  });

  it("replaces plain text literally, without expanding $", () => {
    const result = findReplace("cost: 5", "5", "$10", { regex: false, caseSensitive: true, wholeWord: false });
    expect(result.output).toBe("cost: $10");
    expect(result.count).toBe(1);
  });

  it("expands capture groups in regex mode", () => {
    const result = findReplace("John Doe", "(\\w+) (\\w+)", "$2, $1", {
      regex: true,
      caseSensitive: true,
      wholeWord: false,
    });
    expect(result.output).toBe("Doe, John");
  });

  it("reports a broken regex instead of throwing", () => {
    const result = findReplace("x", "(", "", { regex: true, caseSensitive: true, wholeWord: false });
    expect(result.error).toContain("Invalid regular expression");
  });

  it("cleans markup, spacing and hidden characters", () => {
    const output = cleanText("<p>  hello\u200b  </p>\n\n\nnext", {
      trimLines: true,
      collapseSpaces: true,
      removeBlankLines: true,
      stripHtml: true,
      removeZeroWidth: true,
      normalizeQuotes: true,
    });
    expect(output).toBe("hello\nnext");
  });
});

describe("generateLorem", () => {
  it("honours the requested word count", () => {
    expect(generateLorem({ unit: "words", count: 12, startWithClassic: false }).split(" ")).toHaveLength(12);
  });

  it("starts with the classic opening when asked", () => {
    expect(generateLorem({ unit: "sentences", count: 2, startWithClassic: true })).toMatch(/^Lorem ipsum/);
  });

  it("separates paragraphs with a blank line", () => {
    expect(generateLorem({ unit: "paragraphs", count: 3, startWithClassic: false }).split("\n\n")).toHaveLength(3);
  });
});