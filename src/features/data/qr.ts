// QR code generation. `qrcode-generator` produces the module matrix; we draw it
// as an SVG string so it scales crisply and downloads as a real vector file.
import qrcode from "qrcode-generator";

export type QrEcc = "L" | "M" | "Q" | "H";

export type QrResult =
  | { ok: true; svg: string; modules: number; dataUrl: string }
  | { ok: false; error: string };

export function buildQrSvg(text: string, opts: { ecc: QrEcc; margin: number; dark: string; light: string }): QrResult {
  const value = text.trim();
  if (!value) return { ok: false, error: "Enter the text or URL to encode." };
  if (value.length > 2953) {
    return { ok: false, error: "That is too long for a QR code (about 2,900 characters maximum)." };
  }

  let qr: ReturnType<typeof qrcode>;
  try {
    qr = qrcode(0, opts.ecc);
    qr.addData(value);
    qr.make();
  } catch {
    return {
      ok: false,
      error: "The content is too long for one QR code. Shorten it or lower the error correction level.",
    };
  }

  const count = qr.getModuleCount();
  const margin = Math.max(0, Math.min(10, opts.margin));
  const size = count + margin * 2;
  const paths: string[] = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) paths.push(`M${col + margin} ${row + margin}h1v1h-1z`);
    }
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">`,
    `<rect width="${size}" height="${size}" fill="${opts.light}"/>`,
    `<path d="${paths.join("")}" fill="${opts.dark}"/>`,
    "</svg>",
  ].join("");

  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return { ok: true, svg, modules: count, dataUrl };
}