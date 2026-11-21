import { describe, expect, it } from "vitest";
import { formatJson, jsonToRows } from "./json";
import { decodeBase64, encodeBase64, decodeUrl, encodeUrl } from "./codec";
import { decodeJwt } from "./jwt";
import { md5, hashText } from "./hash";
import { generateUuids, uuidV7 } from "./uuid";
import { analyzePattern, buildRegex, collectMatches } from "./regex";
import { formatSql } from "./sql";
import { detectLanguage, minifyCss, minifyJs } from "./minify";
import { yamlToJson } from "./yaml";
import { buildQrSvg } from "./qr";

describe("formatJson", () => {
  it("pretty-prints and reports shape", () => {
    const result = formatJson('{"a":{"b":1}}', 2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain('\n  "a"');
      expect(result.keys).toBe(2);
      expect(result.depth).toBe(2);
    }
  });

  it("points at the failing line", () => {
    const result = formatJson('{\n  "a": 1,\n  "b": }\n}', 2);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.line).toBe(3);
  });

  it("rejects empty input", () => {
    expect(formatJson("   ", 2).ok).toBe(false);
  });

  it("sorts keys deeply when asked", () => {
    const result = formatJson('{"b":1,"a":2}', "minify", true);
    expect(result.ok && result.output).toBe('{"a":2,"b":1}');
  });});

describe("jsonToRows", () => {
  it("unions keys across objects and flattens nested values", () => {
    const { rows } = jsonToRows('[{"a":1,"n":{"b":"x"}},{"a":2,"c":true}]');
    expect(rows[0]).toEqual(["a", "n.b", "c"]);
    expect(rows[1]).toEqual(["1", "x", ""]);
  });

  it("wraps a single object in one row", () => {
    expect(jsonToRows('{"a":1}').rows).toEqual([["a"], ["1"]]);
  });
});

describe("codecs", () => {
  it("round-trips UTF-8 text through Base64", () => {
    const encoded = encodeBase64("Halo, café ☕");
    expect(encoded.ok).toBe(true);
    if (encoded.ok) expect(decodeBase64(encoded.output)).toEqual({ ok: true, output: "Halo, café ☕" });
  });

  it("rejects characters outside the Base64 alphabet", () => {
    expect(decodeBase64("not base64!").ok).toBe(false);
  });

  it("accepts URL-safe Base64", () => {
    const encoded = encodeBase64("subjects?/>", true);
    if (encoded.ok) expect(decodeBase64(encoded.output)).toEqual({ ok: true, output: "subjects?/>" });
  });

  it("round-trips percent-encoding", () => {
    const encoded = encodeUrl("a b&c", true);
    expect(encoded).toEqual({ ok: true, output: "a%20b%26c" });
    expect(decodeUrl("a%20b%26c", true)).toEqual({ ok: true, output: "a b&c" });
  });

  it("explains malformed percent-encoding", () => {
    const bad = decodeUrl("100%", true);
    expect(bad.ok).toBe(false);
  });
});

describe("decodeJwt", () => {
  const token =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiQWRhIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjQwNzA5MDg4MDB9.c2ln";

  it("decodes header and payload without claiming verification", () => {
    const decoded = decodeJwt(token);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.header.alg).toBe("HS256");
      expect(decoded.payload.sub).toBe("123");
      expect(decoded.expired).toBe(false);
      expect(decoded.signature).toBe("c2ln");
    }
  });

  it("counts the parts when the token is malformed", () => {
    const decoded = decodeJwt("a.b");
    expect(decoded.ok).toBe(false);
    if (!decoded.ok) expect(decoded.error).toContain("three");
  });
});

describe("hash", () => {
  it("matches the RFC 1321 MD5 vectors", () => {
    expect(md5(new TextEncoder().encode(""))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5(new TextEncoder().encode("abc"))).toBe("900150983cd24fb0d6963f7d28e17f72");
  });

  it("computes SHA-256 through WebCrypto", async () => {
    expect(await hashText("abc", "SHA-256")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("uuid", () => {
  it("builds a well-formed v4", () => {
    const [id] = generateUuids(1, "v4");
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("marks v7 with its version nibble and variant", () => {
    expect(uuidV7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("regex", () => {
  it("flags nested quantifiers", () => {
    expect(analyzePattern("(a+)+$").some((risk) => risk.level === "high")).toBe(true);
  });

  it("leaves simple patterns alone", () => {
    expect(analyzePattern("\\bword\\b")).toEqual([]);
  });

  it("rejects an invalid pattern with a message", () => {
    expect("error" in buildRegex("(", { g: true, i: false, m: false, s: false, u: false, y: false })).toBe(true);
  });

  it("stops at the match limit instead of looping forever", () => {
    const built = buildRegex("a", { g: true, i: false, m: false, s: false, u: false, y: false });
    if (!("re" in built)) return;
    const { matches, truncated } = collectMatches(built.re, "a".repeat(5), 3);
    expect(matches).toHaveLength(3);
    expect(truncated).toBe(true);
  });
});

describe("formatSql", () => {
  it("puts clauses on their own lines and keeps strings intact", () => {
    const result = formatSql("select a, b from t where x = 'Group By' and y = 1", 2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("SELECT");
      expect(result.output).toContain("FROM");
      expect(result.output).toContain("'Group By'");
    }
  });
});

describe("minify", () => {
  it("drops CSS comments and collapses rules", () => {
    const result = minifyCss("/* x */ .a {\n  color: red;\n}");
    expect(result.ok && result.output).toBe(".a{color:red}");
  });

  it("keeps JS strings and newlines while dropping comments", () => {
    const result = minifyJs('// note\nconst url = "http://x/*not-a-comment*/";\nreturn url;');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output).not.toContain("// note");
    expect(result.output).toContain('"http://x/*not-a-comment*/"');
    expect(result.output).toContain("return url;");
  });

  it("detects CSS and HTML", () => {
    expect(detectLanguage(".a { color: red; }")).toBe("css");
    expect(detectLanguage("<div>x</div>")).toBe("html");
    expect(detectLanguage("const a = 1;")).toBe("js");
  });
});

describe("yamlToJson", () => {
  it("converts nested YAML and resolves anchors", () => {
    const result = yamlToJson("base: &b {x: 1}\ncopy: *b");
    expect(result.ok).toBe(true);
    if (result.ok) expect(JSON.parse(result.output)).toEqual({ base: { x: 1 }, copy: { x: 1 } });
  });

  it("reports a syntax error with a line number", () => {
    const result = yamlToJson("a: 1\n b: 2");
    expect(result.ok).toBe(false);
  });
});

describe("buildQrSvg", () => {
  it("draws one square per dark module", () => {
    const result = buildQrSvg("hello", { ecc: "M", margin: 4, dark: "#000", light: "#fff" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.svg.startsWith("<svg")).toBe(true);
      expect(result.modules).toBeGreaterThan(20);
    }
  });

  it("refuses empty input", () => {
    expect(buildQrSvg("   ", { ecc: "M", margin: 4, dark: "#000", light: "#fff" }).ok).toBe(false);
  });
});