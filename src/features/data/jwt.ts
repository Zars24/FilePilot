// JWT inspection only. This never verifies a signature — it decodes the header
// and payload so you can read them. The UI states that plainly; do not imply
// otherwise.
export type JwtPart = Record<string, unknown>;

export type JwtDecoded =
  | {
      ok: true;
      header: JwtPart;
      payload: JwtPart;
      signature: string;
      /** Registered-claim timestamps rendered as ISO strings. */
      times: { issuedAt?: string; expiresAt?: string; notBefore?: string };
      expired?: boolean;
      notYetValid?: boolean;
    }
  | { ok: false; error: string };

export function decodeJwt(token: string): JwtDecoded {
  const parts = token.trim().replace(/^Bearer\s+/i, "").split(".");
  if (parts.length !== 3) {
    return {
      ok: false,
      error: `A JWT has three dot-separated parts (header.payload.signature); this has ${parts.length}.`,
    };
  }

  const header = readJson(parts[0]);
  if (!header.ok) return { ok: false, error: `Header: ${header.error}` };
  const payload = readJson(parts[1]);
  if (!payload.ok) return { ok: false, error: `Payload: ${payload.error}` };

  const get = (key: string): number | undefined => {
    const value = payload.value[key];
    return typeof value === "number" ? value : undefined;
  };
  const iat = get("iat");
  const exp = get("exp");
  const nbf = get("nbf");
  const now = Math.floor(Date.now() / 1000);

  return {
    ok: true,
    header: header.value,
    payload: payload.value,
    signature: parts[2],
    times: {
      issuedAt: iat ? iso(iat) : undefined,
      expiresAt: exp ? iso(exp) : undefined,
      notBefore: nbf ? iso(nbf) : undefined,
    },
    expired: exp !== undefined ? exp < now : undefined,
    notYetValid: nbf !== undefined ? nbf > now : undefined,
  };
}

function readJson(segment: string): { ok: true; value: JwtPart } | { ok: false; error: string } {
  try {
    const normalised = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalised + "=".repeat((4 - (normalised.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const value = JSON.parse(json);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, error: "expected a JSON object." };
    }
    return { ok: true, value: value as JwtPart };
  } catch {
    return { ok: false, error: "not valid Base64URL-encoded JSON." };
  }
}

function iso(seconds: number): string {
  return new Date(seconds * 1000).toISOString();
}