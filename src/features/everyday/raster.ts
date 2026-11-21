// Rasterise a locally generated SVG string to a PNG blob via canvas. Used by the
// barcode and business card exports; no network, no external converter.

export async function svgToPngBlob(
  svg: string,
  width: number,
  height: number,
  background?: string,
): Promise<Blob | null> {
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const image = new Image();
  image.src = dataUrl;
  try {
    await image.decode();
  } catch {
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(image, 0, 0, width, height);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}
