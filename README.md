# FilePilot

**One workspace. Countless everyday tasks.**

FilePilot is a browser-based workspace that collects the small file, document and data tasks people do every day — merging PDFs, converting images, building an invoice, formatting JSON — behind one consistent interface instead of a dozen scattered websites.

Most operations run entirely in your browser. Files are read with the File API, processed in the tab, and handed back as a download; nothing is uploaded to a server. The tools that must reach the network are listed explicitly below.

**Status: Active Development.**

---

## Product overview

The application is a single home workspace with a searchable catalog of 85 tools grouped into nine categories: PDF, image, audio, video, AI, document, text, developer and everyday. Each tool has its own page with the same shell: file input, optional settings, a run action, per-file progress and a result panel. The registry in `src/features/registry.ts` is the single source of truth for tool metadata, and the UI is available in English and Indonesian with light and dark themes.

## Screenshots

Home workspace, light theme:

![FilePilot home workspace in light theme](public/screenshots/filepilot-desktop-light.png)

Home workspace, dark theme:

![FilePilot home workspace in dark theme](public/screenshots/filepilot-desktop-dark.png)

Mobile layout:

![FilePilot home workspace on a mobile viewport](public/screenshots/filepilot-mobile.png)

Tool page (QR Code Generator):

![FilePilot tool detail page for the QR Code Generator](public/screenshots/filepilot-tool-detail.png)

## Key capabilities

### PDF

- Merge, split and reorganize PDFs
- Convert images to PDF and PDF pages to images
- Rotate, watermark and add page numbers
- Extract embedded images and text
- Read and edit document metadata

### Image

- Compress, convert, resize, crop, rotate and flip
- Add watermarks to images
- Pick colors and export HEX / RGB / HSL values
- Convert images to Base64 and Base64 back to images
- Build multi-image collages
- Generate favicons
- Build animated GIFs from images and recompress existing GIFs

### Audio

- Convert MP3, WAV, FLAC, OGG, Opus, AAC, M4A and WebM audio to MP3 or WAV
- Trim a clip to a start/end range
- Read and write tags (title, artist, album, album artist, genre, year, track, comment) for MP3, M4A, FLAC, OGG, WAV and WebM
- Reduce background noise with a high-pass filter and a smoothed noise gate

### Video

- Trim and re-encode video to MP4 (H.264) or WebM (VP9)
- Compress video by resolution preset, quality and optional audio removal
- Extract a video's audio track as MP3 or WAV
- Convert a video range to an animated GIF
- Change frame rate between 15 and 60 fps
- Convert GIFs to MP4 or WebM

### AI

- Upscale images 4× with Real-ESRGAN general x4v3
- Remove image backgrounds with U²-Net portable, keeping transparency or filling a solid colour
- Denoise images with SwinIR colour denoising, blended with the original by a strength slider
- Resize video 1.5×–3× with the browser's high-quality scaler — this one is a resample, not a neural upscale; the tool page states the reason

### Document

- Word, Excel and PowerPoint to PDF
- PDF to Word
- CSV to Excel and Excel to CSV
- Markdown to PDF and Markdown to HTML
- View CSV files as tables
- Merge documents, compare text and format academic documents

### Text

- Word and character counts
- Case conversion, duplicate-line removal and sorting
- Find & replace, text diff checking and text cleaning
- Lorem Ipsum generation and a Markdown editor
- HTML and JSON formatting

### Developer

- XML, SQL and JSON formatting
- YAML to JSON, JSON to CSV
- Base64 and URL encoding / decoding
- JWT decoding (decoding only — signatures are not verified)
- UUID and hash generation
- Regex testing
- HTML / CSS / JS minification

### Everyday

- QR code and barcode generation
- Unit, currency and time zone conversion
- Percentage, age and date calculators
- Invoice, receipt, resume and business card generators

## Technology

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, static export) |
| UI | React 19, TypeScript |
| Styling | Tailwind CSS 4 via the Turbopack plugin, custom design tokens |
| PDF | `pdf-lib` for writing, `pdfjs-dist` for rendering and extraction |
| Archives | `fflate` |
| Media | `mediabunny` for container demux/mux, WebCodecs for codecs, `@breezystack/lamejs` for MP3 |
| GIF | `gifenc` for encoding, `gifuct-js` for decoding |
| AI | `onnxruntime-web` (WASM backend) running Real-ESRGAN, U²-Net and SwinIR |
| Codes and data | `qrcode-generator`, `yaml` |
| Unit tests | Vitest |
| End-to-end tests | Playwright with `@axe-core/playwright` |

Fonts are loaded through `next/font` (Fraunces, Geist, Geist Mono). No CSS or component framework beyond Tailwind is used.

Video and GIF-from-video tools need WebCodecs (`VideoEncoder`). Chrome, Edge and Safari can encode video; Firefox cannot yet, and the tools report that instead of failing silently.

## Privacy and local-first processing

- All tools are marked `privacy: "local"` in the registry.
- Files are handled through the browser File API and Canvas/WebCodecs in the tab. They are not uploaded.
- PDF.js worker and companion assets are served from the same origin (`/pdfjs/`); the ONNX Runtime WASM files are copied into `/ort/` for the same reason. Neither is loaded from a CDN.
- There is no backend, no account system and no analytics or telemetry code in this repository.
- Theme and language preferences are stored in `localStorage` only.

**Two things reach the network:**

- The **Currency Converter** requests exchange rates from `open.er-api.com` (no API key). If the request fails, the tool reports the error instead of showing an invented rate. Rates are cached in memory for the session and the provider's timestamp is displayed.
- The **AI tools** download their model weights from Hugging Face on first use: about 4.4 MB for U²-Net, 4.6 MB for Real-ESRGAN and 52 MB for SwinIR. The browser caches them, so later runs reuse the cached file. Only the model is fetched — never your images. Each tool page states which model it runs and roughly how long it takes.

A Content Security Policy is shipped in `public/_headers` (Netlify, Cloudflare Pages) and `vercel.json` (Vercel). The `_headers` copy allows `'wasm-unsafe-eval'` for ONNX Runtime and adds `https://huggingface.co` / `https://*.hf.co` to `connect-src` for model downloads; a host that serves this build must keep both allowances, or the AI tools cannot start. `vercel.json` still carries the narrower policy, so those two entries have to be ported there before deploying to Vercel.

## Installation and local development

Requirements: Node.js 20.9 or newer (the version required by the pinned Next.js release).

```bash
git clone <your-repository-url>
cd filepilot
npm install
npm run dev
```

Open `http://localhost:3000`.

`predev` copies the PDF.js worker and companion assets from `node_modules/pdfjs-dist` into `public/pdfjs/`, and the ONNX Runtime WASM files from `node_modules/onnxruntime-web` into `public/ort/`. Both directories are generated and ignored by Git; they are recreated automatically on `dev` and `build`, or manually with `npm run pdfjs:assets` and `npm run ort:assets`.

## npm scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the development server (copies PDF.js and ONNX Runtime assets first) |
| `npm run build` | Static export build into `out/` (copies PDF.js and ONNX Runtime assets first) |
| `npm run start` | Serve the built `out/` directory with `sirv` on port 3000 |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run pdfjs:assets` | Copy the PDF.js worker and assets into `public/pdfjs/` |
| `npm run ort:assets` | Copy the ONNX Runtime WASM files into `public/ort/` |

## Static deployment

The project builds with `output: "export"`, so `npm run build` produces a fully static site in `out/`. There is no server, no route handler and no dynamic server API. `trailingSlash: true` emits `tools/<slug>/index.html` so prefetches resolve on a plain static host.

Optional build-time variable:

- `NEXT_PUBLIC_SITE_URL` — absolute origin used for canonical URLs, `robots.txt` and `sitemap.xml`. When unset, the code falls back to a placeholder origin that only keeps local builds valid.

Because `next.config` headers are unavailable with static export, security and cache headers live in `public/_headers` (Netlify, Cloudflare Pages) and `vercel.json` (Vercel). Hosts that read neither file need those headers configured manually.

No live demo URL is documented here — none has been verified.

## Development status

**Active Development.** All 85 registered tools are implemented; the codebase, catalog and design are still being refined.

## Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| Batch 1–4 | Core PDF, image, document, text, developer and everyday tools | Completed |
| Batch 5 | Audio, video, GIF and AI tools | Completed |
| Batch 6 | File & archive tools | Planned |
| Batch 7 | Workspace & smart utilities | Planned |

The roadmap may evolve; planned batches are not commitments and may change in scope, order or naming.

## Limitations

- Processing happens in the tab, so memory is the ceiling. Per-file limits are 100 MB for PDFs, 25 MB for images, 50 MB for Office documents, 10 MB for text, 80 MB for audio and 500 MB for video. Audio is decoded in full, so a clip longer than five minutes is rejected.
- Video output and GIF export rely on WebCodecs video encoding, which Chrome, Edge and Safari provide and Firefox does not. Those tools report the limitation instead of failing silently. GIFs are capped at 400 frames and 25 megapixels of composited frames.
- AI tools fetch their models from Hugging Face the first time they run (4.4 MB for U²-Net, 4.6 MB for Real-ESRGAN, 52 MB for SwinIR). Inference is single-threaded WASM because the app is not cross-origin isolated: expect roughly 10 s to upscale a 512 px image, 40 s at 1024 px, and about 8 s per 128 px tile when denoising.
- The **AI Video Upscaler** enlarges video with a high-quality resample. It is not a neural upscale: one model pass per frame would take hours for a normal clip, so the tool page says so and points to the AI Image Upscaler for frame-by-frame reconstruction.
- The **Currency Converter** needs a network request; every other tool works offline once its assets are loaded.

## Project structure

```
src/
  app/            App Router pages, metadata routes (manifest, robots, sitemap)
  components/     Shell, workspace, tool UIs, file inputs and shared primitives
  features/       Tool registry plus processing code (pdf, image, media, ai, doc, text, data, everyday)
  i18n/           English and Indonesian dictionaries
  lib/            Small shared helpers
  styles/         Design tokens
scripts/          PDF.js and ONNX Runtime asset copies, screenshot capture
e2e/              Playwright specs
public/           Static assets, security headers
```

## License

Released under the MIT License. See [LICENSE](LICENSE).