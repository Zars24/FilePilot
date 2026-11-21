# FilePilot

**One workspace. Countless everyday tasks.**

FilePilot is a browser-based workspace that collects the small file, document and data tasks people do every day — merging PDFs, converting images, building an invoice, formatting JSON — behind one consistent interface instead of a dozen scattered websites.

Most operations run entirely in your browser. Files are read with the File API, processed in the tab, and handed back as a download; nothing is uploaded to a server. The tools that must reach the network are listed explicitly below.

**Status: Active Development.**

---

## Product overview

The application is a single home workspace with a searchable catalog of 69 tools grouped into six categories. Each tool has its own page with the same shell: file input, optional settings, a run action, per-file progress and a result panel. The registry in `src/features/registry.ts` is the single source of truth for tool metadata, and the UI is available in English and Indonesian with light and dark themes.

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
| Codes and data | `qrcode-generator`, `yaml` |
| Unit tests | Vitest |
| End-to-end tests | Playwright with `@axe-core/playwright` |

Fonts are loaded through `next/font` (Fraunces, Geist, Geist Mono). No CSS or component framework beyond Tailwind is used.

## Privacy and local-first processing

- All tools are marked `privacy: "local"` in the registry.
- Files are handled through the browser File API and Canvas/web workers in the tab. They are not uploaded.
- PDF.js worker and companion assets are served from the same origin (`/pdfjs/`), not from a CDN.
- There is no backend, no account system and no analytics or telemetry code in this repository.
- Theme and language preferences are stored in `localStorage` only.

**One tool needs internet access:** the **Currency Converter** requests exchange rates from `open.er-api.com` (no API key). If the request fails, the tool reports the error instead of showing an invented rate. Rates are cached in memory for the session and the provider's timestamp is displayed.

A Content Security Policy restricting `connect-src` to `'self'` is shipped in `public/_headers` and `vercel.json`; hosts that serve the currency tool need `connect-src` to allow that endpoint.

## Installation and local development

Requirements: Node.js 20.9 or newer (the version required by the pinned Next.js release).

```bash
git clone <your-repository-url>
cd filepilot
npm install
npm run dev
```

Open `http://localhost:3000`.

`predev` copies the PDF.js worker and companion assets from `node_modules/pdfjs-dist` into `public/pdfjs/`. That directory is generated and ignored by Git; it is recreated automatically on `dev` and `build`, or manually with `npm run pdfjs:assets`.

## npm scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the development server (copies PDF.js assets first) |
| `npm run build` | Static export build into `out/` (copies PDF.js assets first) |
| `npm run start` | Serve the built `out/` directory with `sirv` on port 3000 |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run pdfjs:assets` | Copy the PDF.js worker and assets into `public/pdfjs/` |

## Static deployment

The project builds with `output: "export"`, so `npm run build` produces a fully static site in `out/`. There is no server, no route handler and no dynamic server API. `trailingSlash: true` emits `tools/<slug>/index.html` so prefetches resolve on a plain static host.

Optional build-time variable:

- `NEXT_PUBLIC_SITE_URL` — absolute origin used for canonical URLs, `robots.txt` and `sitemap.xml`. When unset, the code falls back to a placeholder origin that only keeps local builds valid.

Because `next.config` headers are unavailable with static export, security and cache headers live in `public/_headers` (Netlify, Cloudflare Pages) and `vercel.json` (Vercel). Hosts that read neither file need those headers configured manually.

No live demo URL is documented here — none has been verified.

## Development status

**Active Development.** All 69 registered tools are implemented; the codebase, catalog and design are still being refined.

## Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| Batch 1–4 | Core PDF, image, document, text, developer and everyday tools | Completed |
| Batch 5 | Media tools | Planned |
| Batch 6 | File & archive tools | Planned |
| Batch 7 | Workspace & smart utilities | Planned |

The roadmap may evolve; planned batches are not commitments and may change in scope, order or naming.

## Project structure

```
src/
  app/            App Router pages, metadata routes (manifest, robots, sitemap)
  components/     Shell, workspace, tool UIs, file inputs and shared primitives
  features/       Tool registry plus processing code (pdf, image, doc, text, data, everyday)
  i18n/           English and Indonesian dictionaries
  lib/            Small shared helpers
  styles/         Design tokens
scripts/          PDF.js asset copy, screenshot capture
e2e/              Playwright specs
public/           Static assets, security headers
```

## License

No license has been added to this repository yet. A license will be chosen by the project owner; until then, all rights are reserved by default.