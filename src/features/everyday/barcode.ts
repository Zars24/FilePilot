// Barcode encoding for CODE128 (subset B), EAN-13, EAN-8 and UPC-A. Module
// patterns are built here and drawn as an SVG string, so the result is a real
// vector barcode with no external service or library.

export type BarcodeFormat = "CODE128" | "EAN13" | "EAN8" | "UPCA";

export type BarcodeError = "chars" | "length" | "checksum";

export type BarcodeOptions = {
  margin?: number;
  barHeight?: number;
  showText?: boolean;
  color?: string;
  background?: string;
};

export type BarcodeResult =
  | { ok: true; svg: string; text: string; modules: number; checksumAdded: boolean }
  | { ok: false; error: BarcodeError };

// Widths of the 107 CODE128 symbols (start A/B/C, data, checksum, stop).
const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

const EAN_L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const EAN_R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
const EAN_G = EAN_R.map((code) => [...code].reverse().join(""));
// Left-half parity for EAN-13: the first digit is encoded by L/G choice.
const EAN_PARITY = ["000000", "001011", "001101", "001110", "010011", "011001", "011100", "010101", "010110", "011010"];

function patternToModules(patterns: string[]): boolean[] {
  const bits: boolean[] = [];
  for (const pattern of patterns) {
    let dark = true;
    for (const width of pattern) {
      const n = Number(width);
      for (let i = 0; i < n; i++) bits.push(dark);
      dark = !dark;
    }
  }
  return bits;
}

/** CODE128 subset B covers printable ASCII 32–126. */
function code128(value: string): boolean[] | null {
  const values: number[] = [104];
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code < 32 || code > 126) return null;
    values.push(code - 32);
  }
  let sum = 104;
  for (let i = 1; i < values.length; i++) sum += values[i] * i;
  values.push(sum % 103, 106);
  return patternToModules(values.map((v) => CODE128_PATTERNS[v]));
}

function checksum(body: string, weightsStartWithThree: boolean): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const weight = i % 2 === 0 ? (weightsStartWithThree ? 3 : 1) : weightsStartWithThree ? 1 : 3;
    sum += Number(body[i]) * weight;
  }
  return (10 - (sum % 10)) % 10;
}

type Digits = { digits: string; added: boolean } | { error: BarcodeError };

function normalizeDigits(value: string, total: number, weightsStartWithThree: boolean): Digits {
  const clean = value.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(clean)) return { error: "chars" };
  if (clean.length === total - 1) {
    return { digits: clean + checksum(clean, weightsStartWithThree), added: true };
  }
  if (clean.length !== total) return { error: "length" };
  const body = clean.slice(0, -1);
  if (checksum(body, weightsStartWithThree) !== Number(clean[total - 1])) return { error: "checksum" };
  return { digits: clean, added: false };
}

function ean13(digits: string): boolean[] {
  const parity = EAN_PARITY[Number(digits[0])];
  const patterns = ["101"];
  for (let i = 0; i < 6; i++) {
    const d = Number(digits[i + 1]);
    patterns.push(parity[i] === "1" ? EAN_G[d] : EAN_L[d]);
  }
  patterns.push("01010");
  for (let i = 7; i < 13; i++) patterns.push(EAN_R[Number(digits[i])]);
  patterns.push("101");
  return patternToModules(patterns);
}

function ean8(digits: string): boolean[] {
  const patterns = ["101"];
  for (let i = 0; i < 4; i++) patterns.push(EAN_L[Number(digits[i])]);
  patterns.push("01010");
  for (let i = 4; i < 8; i++) patterns.push(EAN_R[Number(digits[i])]);
  patterns.push("101");
  return patternToModules(patterns);
}

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&apos;";
    }
  });
}function bitsToPath(bits: boolean[], offset: number, height: number): string {
  const parts: string[] = [];
  let start = -1;
  for (let i = 0; i <= bits.length; i++) {
    if (i < bits.length && bits[i]) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      parts.push(`M${start + offset} 0h${i - start}v${height}h-${i - start}z`);
      start = -1;
    }
  }
  return parts.join("");
}

export function buildBarcodeSvg(value: string, format: BarcodeFormat, options: BarcodeOptions = {}): BarcodeResult {
  const text = value.trim();
  if (!text) return { ok: false, error: "chars" };

  let bits: boolean[] | null = null;
  let encoded = text;
  let checksumAdded = false;

  if (format === "CODE128") {
    bits = code128(text);
    if (!bits) return { ok: false, error: "chars" };
  } else {
    const spec =
      format === "EAN13"
        ? { total: 13, weightsStartWithThree: false }
        : format === "UPCA"
          ? // UPC-A is EAN-13 with an implicit leading zero, so its weights start with 3.
            { total: 12, weightsStartWithThree: true }
          : { total: 8, weightsStartWithThree: true };
    const normalized = normalizeDigits(text, spec.total, spec.weightsStartWithThree);
    if ("error" in normalized) return { ok: false, error: normalized.error };
    encoded = normalized.digits;
    checksumAdded = normalized.added;
    // UPC-A is EAN-13 with an implicit leading zero, which yields the same bars.
    bits = format === "EAN8" ? ean8(encoded) : ean13(format === "UPCA" ? `0${encoded}` : encoded);
  }

  const margin = Math.max(0, Math.min(30, options.margin ?? 10));
  const barHeight = Math.max(20, Math.min(300, options.barHeight ?? 80));
  const showText = options.showText ?? true;
  const color = options.color ?? "#15160f";
  const background = options.background ?? "#fbf9f4";
  const width = bits.length + margin * 2;
  const height = barHeight + (showText ? 18 : 0);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges">`,
    `<rect width="${width}" height="${height}" fill="${background}"/>`,
    `<path d="${bitsToPath(bits, margin, barHeight)}" fill="${color}"/>`,
    showText
      ? `<text x="${width / 2}" y="${barHeight + 14}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" fill="${color}">${escapeXml(encoded)}</text>`
      : "",
    "</svg>",
  ].join("");

  return { ok: true, svg, text: encoded, modules: bits.length, checksumAdded };
}