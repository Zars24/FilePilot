// Business card artwork. Rendered as an SVG string at true print size (90 × 55 mm
// at 300 dpi = 1063 × 650 px), so the same markup serves the on-screen preview,
// the PNG download and print. Text is placed in an SVG <text>; there is no
// external image unless the user uploads one, which stays a data URL.

export type CardLayout = "classic" | "split" | "minimal";

export type CardData = {
  name: string;
  title: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  /** Optional data URL of an uploaded logo. */
  logo?: string;
  layout: CardLayout;
  accent: string;
  dark: boolean;
  /** Shown in the name slot while the field is empty, in the active language. */
  placeholderName: string;
};

// 90 × 55 mm at 300 dpi.
export const CARD_W = 1063;
export const CARD_H = 650;

function esc(text: string): string {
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
}

/** Trim a line to a rough character budget so long values cannot overflow. */
function fit(text: string, max: number): string {
  const value = text.trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function buildBusinessCardSvg(data: CardData): string {
  const bg = data.dark ? "#15160f" : "#fbf9f4";
  const fg = data.dark ? "#f3f0e9" : "#15160f";
  const muted = data.dark ? "#c9c3b4" : "#5f5f58";
  const accent = data.accent;
  const name = esc(fit(data.name || data.placeholderName, 34));
  const title = esc(fit(data.title, 46));
  const company = esc(fit(data.company, 40));
  const contact = [data.phone, data.email, data.website].filter((v) => v.trim()).map((v) => esc(fit(v, 44)));
  const address = esc(fit(data.address.replace(/\n/g, ", "), 70));

  const logo = data.logo
    ? `<image href="${data.logo}" x="72" y="64" width="96" height="96" preserveAspectRatio="xMidYMid meet"/>`
    : "";

  const contactLines = contact
    .map((line, i) => `<text x="72" y="${452 + i * 34}" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="${muted}">${line}</text>`)
    .join("");

  const addressLine = address
    ? `<text x="72" y="${452 + contact.length * 34 + (contact.length ? 12 : 0)}" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="${muted}">${address}</text>`
    : "";

  const body =
    data.layout === "split"
      ? [
          `<rect x="0" y="0" width="300" height="${CARD_H}" fill="${accent}"/>`,
          logo ? `<image href="${data.logo}" x="102" y="64" width="96" height="96" preserveAspectRatio="xMidYMid meet"/>` : "",
          `<text x="360" y="270" font-family="Helvetica, Arial, sans-serif" font-size="54" font-weight="bold" fill="${fg}">${name}</text>`,
          `<text x="360" y="318" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="${accent}">${title}</text>`,
          `<text x="360" y="368" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="${muted}">${company}</text>`,
          contact
            .map((line, i) => `<text x="360" y="${452 + i * 34}" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="${muted}">${line}</text>`)
            .join(""),
          address ? `<text x="360" y="${452 + contact.length * 34 + (contact.length ? 12 : 0)}" font-family="Helvetica, Arial, sans-serif" font-size="18" fill="${muted}">${address}</text>` : "",
        ].join("")
      : data.layout === "minimal"
        ? [
            `<rect x="0" y="${CARD_H - 14}" width="${CARD_W}" height="14" fill="${accent}"/>`,
            `<text x="72" y="250" font-family="Helvetica, Arial, sans-serif" font-size="58" font-weight="bold" fill="${fg}">${name}</text>`,
            `<text x="72" y="300" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="${accent}">${title}</text>`,
            `<text x="72" y="356" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="${muted}">${company}</text>`,
            contactLines,
            addressLine,
            logo ? `<image href="${data.logo}" x="${CARD_W - 168}" y="64" width="96" height="96" preserveAspectRatio="xMidYMid meet"/>` : "",
          ].join("")
        : [
            `<rect x="0" y="0" width="${CARD_W}" height="18" fill="${accent}"/>`,
            logo,
            `<text x="${data.logo ? 192 : 72}" y="${data.logo ? 130 : 132}" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="bold" fill="${accent}">${company}</text>`,
            `<text x="72" y="300" font-family="Helvetica, Arial, sans-serif" font-size="56" font-weight="bold" fill="${fg}">${name}</text>`,
            `<text x="72" y="348" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="${muted}">${title}</text>`,
            contactLines,
            addressLine,
          ].join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W}" height="${CARD_H}">`,
    `<rect width="${CARD_W}" height="${CARD_H}" fill="${bg}"/>`,
    body,
    "</svg>",
  ].join("");
}

/** Card PDF: one page at the true 90 × 55 mm trim size, artwork embedded as PNG. */
export const CARD_W_PT = (90 / 25.4) * 72;
export const CARD_H_PT = (55 / 25.4) * 72;

export async function businessCardPdf(pngBytes: ArrayBuffer): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const image = await doc.embedPng(pngBytes);
  const page = doc.addPage([CARD_W_PT, CARD_H_PT]);
  page.drawImage(image, { x: 0, y: 0, width: CARD_W_PT, height: CARD_H_PT });
  return doc.save();
}
