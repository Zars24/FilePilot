// Copies the PDF.js worker + companion assets into public/pdfjs/ (same-origin, D2/D6).
// The worker file name is versioned so it can be cached forever and so the API/worker
// version mismatch trap ("The API version ... does not match the Worker version ...")
// stays visible: the file name must always match the installed pdfjs-dist version.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const src = path.dirname(require.resolve("pdfjs-dist/package.json"));
const version = JSON.parse(await readFile(path.join(src, "package.json"), "utf8")).version;

const outDir = path.join(process.cwd(), "public", "pdfjs");
const workerSrc = path.join(src, "build", "pdf.worker.min.mjs");
if (!existsSync(workerSrc)) throw new Error(`pdfjs worker not found: ${workerSrc}`);

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await cp(workerSrc, path.join(outDir, `pdf.worker.${version}.min.mjs`));

// Companion assets. cmaps/standard_fonts = required; wasm/iccs cover scanned PDFs
// (JBIG2/JPEG2000) and ICC color profiles — optional in v5 but cheap and correctness-safe.
for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  const from = path.join(src, dir);
  if (existsSync(from)) await cp(from, path.join(outDir, dir), { recursive: true });
}

await writeFile(path.join(outDir, "VERSION"), `${version}\n`);
console.log(`[pdfjs] copied worker + assets for pdfjs-dist@${version} -> public/pdfjs/`);
