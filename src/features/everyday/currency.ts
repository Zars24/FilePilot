// Exchange rates come from Open Exchange Rates' free endpoint
// (open.er-api.com), which needs no API key and returns its own update time.
// Rates are never bundled or invented: if the fetch fails, the tool shows the
// failure instead of a number.

export type Rates = {
  base: string;
  /** ISO date string reported by the provider. */
  updated: string;
  /** Provider name reported by the API. */
  source: string;
  rates: Record<string, number>;
};

export type RatesResult = { ok: true; data: Rates } | { ok: false; error: "network" | "shape" | "unsupported" };

const ENDPOINT = "https://open.er-api.com/v6/latest/";

// Session cache: switching amounts must not hit the network again. The UI always
// prints the timestamp from the payload, so a cached rate is never shown as live.
const cache = new Map<string, Rates>();

export function cachedRates(base: string): Rates | undefined {
  return cache.get(base);
}

export async function fetchRates(base: string, signal?: AbortSignal): Promise<RatesResult> {
  const hit = cache.get(base);
  if (hit) return { ok: true, data: hit };

  let response: Response;
  try {
    response = await fetch(`${ENDPOINT}${encodeURIComponent(base)}`, { signal });
  } catch {
    return { ok: false, error: "network" };
  }
  if (!response.ok) return { ok: false, error: "network" };

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, error: "shape" };
  }

  const body = payload as {
    result?: string;
    provider?: string;
    time_last_update_utc?: string;
    base_code?: string;
    rates?: Record<string, unknown>;
  };
  if (body.result === "error") return { ok: false, error: "unsupported" };
  if (!body.rates || typeof body.rates !== "object" || !body.base_code) {
    return { ok: false, error: "shape" };
  }

  const rates: Record<string, number> = {};
  for (const [code, value] of Object.entries(body.rates)) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) rates[code] = value;
  }
  if (Object.keys(rates).length === 0) return { ok: false, error: "shape" };

  const data: Rates = {
    base: body.base_code,
    updated: body.time_last_update_utc ?? "",
    source: body.provider ?? "open.er-api.com",
    rates,
  };
  cache.set(base, data);
  return { ok: true, data };
}

export function rateFor(from: string, to: string, rates: Rates): number {
  if (from === to) return 1;
  return rates.base === from ? (rates.rates[to] ?? NaN) : NaN;
}