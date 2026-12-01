// MIME -> short display label. Pure, so it is unit tested and safe on the client.
const LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/jpg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "image/avif": "AVIF",
  "image/gif": "GIF",
  "image/svg+xml": "SVG",
  "image/tiff": "TIFF",
  "image/bmp": "BMP",
  "audio/mpeg": "MP3",
  "audio/mp3": "MP3",
  "audio/wav": "WAV",
  "audio/x-wav": "WAV",
  "audio/wave": "WAV",
  "audio/flac": "FLAC",
  "audio/ogg": "OGG",
  "audio/opus": "OPUS",
  "audio/webm": "WEBA",
  "audio/mp4": "M4A",
  "audio/aac": "AAC",
  "video/mp4": "MP4",
  "video/quicktime": "MOV",
  "video/webm": "WebM",
  "video/x-matroska": "MKV",
  "video/x-msvideo": "AVI",
  "video/mpeg": "MPEG",
  "text/plain": "TXT",
  "text/csv": "CSV",
  "text/markdown": "MD",
  "application/zip": "ZIP",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
  "application/msword": "DOC",
  "application/vnd.ms-excel": "XLS",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main": "XLSX",
  "text/html": "HTML",
};

export function mimeLabel(mime: string): string {
  const known = LABELS[mime.toLowerCase()];
  if (known) return known;
  const sub = mime.split("/")[1];
  return sub ? sub.toUpperCase() : mime.toUpperCase();
}
