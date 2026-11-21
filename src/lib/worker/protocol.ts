// Message contract between the main thread and processing workers (blueprint §3.2).
// Pure types only — no DOM, no Worker globals. Buffer payloads travel as
// transferables (`ArrayBuffer`) so large files are moved, not copied.

export type WorkerRequest =
  | { id: string; type: "start"; payload: unknown; files: ArrayBuffer[] }
  | { id: string; type: "cancel" };

export type WorkerResponse =
  | { id: string; type: "progress"; file: string; percent: number }
  | { id: string; type: "result"; file: string; bytes: ArrayBuffer; mime: string }
  | { id: string; type: "error"; file: string; code: string; message: string };
