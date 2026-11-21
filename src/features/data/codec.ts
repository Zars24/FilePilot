// Base64 / URL codecs. Text is encoded as UTF-8 bytes so non-ASCII survives;
// URL mode is percent-encoding on the same UTF-8 bytes.
export type CodecResult = { ok: true; output: string } | { ok: false; error: string };

const B64 = /^[A-Za-z0-9+/\-_]*={0,2}$/;

export function encodeBase64(input: string, urlSafe = false): CodecResult {
  try {
    const bytes = new TextEncoder().encode(input);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    let output = btoa(binary);
    if (urlSafe) output = output.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return { ok: true, output };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not encode." };
  }
}

export function decodeBase64(input: string): CodecResult {
  const cleaned = input.trim().replace(/\s+/g, "");
  if (!cleaned) return { ok: false, error: "Paste Base64 first." };
  if (!B64.test(cleaned)) {
    return { ok: false, error: "That is not valid Base64. Only A-Z, a-z, 0-9, +, / and = are allowed." };
  }
  // Accept URL-safe input and restore padding.
  const normalised = cleaned.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const padded = normalised + "=".repeat((4 - (normalised.length % 4)) % 4);

  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return { ok: true, output: new TextDecoder("utf-8", { fatal: false }).decode(bytes) };
  } catch {
    return { ok: false, error: "The Base64 could not be decoded. Check for missing or extra characters." };
  }
}

export function encodeUrl(input: string, component = true): CodecResult {
  try {
    return { ok: true, output: component ? encodeURIComponent(input) : encodeURI(input) };
  } catch {
    return { ok: false, error: "This text contains a character that cannot be encoded (a lone surrogate)." };
  }
}

export function decodeUrl(input: string, component = true): CodecResult {
  try {
    return { ok: true, output: component ? decodeURIComponent(input) : decodeURI(input) };
  } catch {
    return { ok: false, error: "That is not valid percent-encoding. A % must be followed by two hex digits." };
  }
}

/** Query string <-> key/value rows, for the URL tool's table view. */
export function parseQuery(input: string): { rows: [string, string][]; error?: string } {
  const query = input.replace(/^\?/, "").trim();
  if (!query) return { rows: [] };
  try {
    const params = new URLSearchParams(query);
    return { rows: Array.from(params.entries()) };
  } catch {
    return { rows: [], error: "Could not read the query string." };
  }
}

export function buildQuery(rows: readonly (readonly [string, string])[]): string {
  const params = new URLSearchParams();
  for (const [key, value] of rows) if (key !== "") params.append(key, value);
  return params.toString();
}