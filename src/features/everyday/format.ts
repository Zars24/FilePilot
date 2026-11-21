// Shared number and money formatting for the everyday tools. Kept free of DOM
// so the maths modules stay testable and reusable.

export function formatNumber(value: number, digits = 6): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-6 || abs >= 1e15)) return value.toExponential(4);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(
    Number(value.toFixed(digits)),
  );
}

/** Currencies offered by the converters and the invoice/receipt forms. */
export const CURRENCIES = [
  "IDR",
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "SGD",
  "MYR",
  "AUD",
  "CAD",
  "CHF",
  "CNY",
  "HKD",
  "KRW",
  "INR",
  "THB",
  "PHP",
  "VND",
  "NZD",
  "SAR",
  "AED",
  "BRL",
  "ZAR",
  "TRY",
  "MXN",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
] as const;

export function formatMoney(value: number, currency: string, locale = "en"): string {
  if (!Number.isFinite(value)) return "—";
  try {
    return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "IDR" || currency === "JPY" || currency === "KRW" || currency === "VND" ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency} ${formatNumber(value, 2)}`;
  }
}

/** Round to cents without float drift (0.1 + 0.2 problems). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Turn user text into a filename stem that no OS will reject. */
export function safeFileStem(value: string, fallback: string): string {
  const stem = value.trim().replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return stem || fallback;
}
