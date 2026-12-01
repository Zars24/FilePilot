// Pure boundary validation (blueprint §1.4, §2.4, §7.4). Runs before any heavy
// processing so oversized or wrong-type files are rejected with a specific
// message instead of failing silently. No DOM access — safe to unit test.

export const LIMITS = {
  pdfBytes: 100 * 1024 * 1024, // 100 MB
  imageBytes: 25 * 1024 * 1024, // 25 MB
  docBytes: 50 * 1024 * 1024, // 50 MB — DOCX/XLSX/PPTX
  textBytes: 10 * 1024 * 1024, // 10 MB — CSV/Markdown/plain text
  audioBytes: 80 * 1024 * 1024, // 80 MB
  videoBytes: 500 * 1024 * 1024, // 500 MB
  maxFiles: 25,
} as const;

export type FileLike = { name: string; size: number; type: string };

export type FileErrorCode = "too-many" | "too-large" | "bad-type";

export type FileError = {
  code: FileErrorCode;
  name?: string;
  message: string;
  /** Raw values so the UI can render the message in the active language. */
  count?: number;
  max?: number;
  mb?: number;
  badType?: string;
};
export type ValidationResult = { ok: true } | { ok: false; errors: FileError[] };

// MIME detection is unreliable: Safari reports `.csv` as `application/vnd.ms-excel`
// and Windows reports `""` for `.md`. A type the browser does not know must not
// block the upload; each tool's parser still rejects content it cannot read.
const EXTENSIONS: Record<string, readonly string[]> = {
  "application/pdf": ["pdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ["docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["xlsx"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ["pptx"],
  "text/csv": ["csv"],
  "text/plain": ["txt", "csv", "md"],
  "text/markdown": ["md", "txt"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "image/svg+xml": ["svg"],
  "audio/mpeg": ["mp3"],
  "audio/mp3": ["mp3"],
  "audio/wav": ["wav"],
  "audio/x-wav": ["wav"],
  "audio/wave": ["wav"],
  "audio/flac": ["flac"],
  "audio/ogg": ["ogg", "oga", "opus"],
  "audio/opus": ["opus", "ogg"],
  "audio/webm": ["weba", "webm"],
  "audio/mp4": ["m4a", "mp4", "aac"],
  "audio/aac": ["aac", "m4a"],
  "video/mp4": ["mp4", "m4v"],
  "video/quicktime": ["mov"],
  "video/webm": ["webm"],
  "video/x-matroska": ["mkv"],
  "video/x-msvideo": ["avi"],
  "video/mpeg": ["mpeg", "mpg"],
};

export function matchesType(file: FileLike, accepts: readonly string[]): boolean {
  if (accepts.length === 0 || file.type === "" || accepts.includes(file.type)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return accepts.some((type) => EXTENSIONS[type]?.includes(ext));
}

export type ValidateOptions = {
  /** Accepted MIME types; empty array accepts any type. */
  accepts: readonly string[];
  /** Per-file size ceiling in bytes. */
  maxBytes: number;
  /** Overrides LIMITS.maxFiles when provided. */
  maxFiles?: number;
};

export function validateSelection(
  files: readonly FileLike[],
  opts: ValidateOptions,
): ValidationResult {
  const maxFiles = opts.maxFiles ?? LIMITS.maxFiles;
  const errors: FileError[] = [];

  if (files.length > maxFiles) {
    errors.push({
      code: "too-many",
      message: `Too many files: ${files.length}. Maximum is ${maxFiles}.`,
      count: files.length,
      max: maxFiles,
    });
  }

  for (const file of files) {
    if (file.size > opts.maxBytes) {
      errors.push({
        code: "too-large",
        name: file.name,
        message: `${file.name} is larger than the ${opts.maxBytes} byte limit.`,
        mb: Math.round(opts.maxBytes / 1024 / 1024),
      });
    }
    if (!matchesType(file, opts.accepts)) {
      errors.push({
        code: "bad-type",
        name: file.name,
        message: `${file.name} has unsupported type ${file.type || "unknown"}.`,
        badType: file.type || "unknown",
      });
    }
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
