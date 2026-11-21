"use client";
// Dynamic import only

let fflate: typeof import("fflate") | null = null;

async function loadFflate() {
  if (fflate) return;
  fflate = await import("fflate");
}

/**
 * Create a ZIP file from multiple entries.
 * Uses fflate for synchronous-style async zipping.
 */
export async function createZip(
  files: { name: string; data: Uint8Array }[]
): Promise<Blob> {
  await loadFflate();
  const fflateInst = fflate;
  if (!fflateInst) throw new Error("fflate failed to load");

  return new Promise((resolve, reject) => {
    const map: Record<string, Uint8Array> = {};
    for (const f of files) {
      map[f.name] = f.data;
    }

    fflateInst.zip(
      map,
      { level: 6 },
      (err, data) => {
        if (err) reject(err);
        else if (data) resolve(new Blob([data], { type: "application/zip" }));
        else reject(new Error("ZIP returned no data"));
      }
    );
  });
}
