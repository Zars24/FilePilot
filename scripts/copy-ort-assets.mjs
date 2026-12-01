// Copies the onnxruntime-web WASM runtime into public/ort/ so the AI tools load
// it same-origin (the CSP has no cross-origin script allowance). Regenerate with
// `npm run ort:assets`; the files are versioned by the installed package.
import { cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
// Resolve through an exported asset subpath: `onnxruntime-web/package.json` is
// not in the package's `exports` map, so resolving it throws ERR_PACKAGE_PATH_NOT_EXPORTED.
const src = path.dirname(require.resolve("onnxruntime-web/ort-wasm-simd-threaded.wasm"));
const version = JSON.parse(
  await readFile(path.join(path.dirname(src), "package.json"), "utf8"),
).version;

const outDir = path.join(process.cwd(), "public", "ort");
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

// Only the WASM-EP pair is used (single thread, no WebGPU/JSEP/asyncify), so the
// other ~70 MB of variants stay out of the build.
const files = (await readdir(src)).filter((name) => /^ort-wasm-simd-threaded\.(wasm|mjs)$/.test(name));
if (files.length === 0) throw new Error(`no onnxruntime wasm files found in ${src}`);

for (const name of files) {
  await cp(path.join(src, name), path.join(outDir, name));
}

console.log(`[ort] copied ${files.length} wasm runtime files for onnxruntime-web@${version} -> public/ort/`);
