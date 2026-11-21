// Pure filename utilities. No DOM, no imports.

export function stripPdfExtension(name: string): string {
  return name.replace(/\.pdf$/i, "");
}

export function numberedFilename(original: string, number: number, total: number): string {
  const dot = original.lastIndexOf(".");
  const base = dot > 0 ? original.slice(0, dot) : original;
  const ext = dot > 0 ? original.slice(dot) : "";
  const padding = String(total).length;
  return `${base}_${String(number).padStart(padding, "0")}${ext}`;
}

export function suggestFilename(base: string, ext: string, index?: number): string {
  const suffix = index !== undefined ? `-${String(index).padStart(2, "0")}` : "";
  return `${base}${suffix}.${ext}`;
}
