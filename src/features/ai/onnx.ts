"use client";

// Local ONNX inference for the AI tools. Models are fetched once from the
// Hugging Face CDN, cached by the browser, and run on onnxruntime-web's WASM
// backend — no server, no upload. Each model is small enough for tab memory.

export type Pixels = { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number };
export type LoadProgress = (percent: number, phase: "download" | "init") => void;

export const MODELS = {
  /** U²-Net portable — salient-object segmentation for background removal. */
  u2netp: {
    url: "https://huggingface.co/nfa04/u2netp-onnx/resolve/main/u2netp.onnx",
    bytes: 4.4 * 1024 * 1024,
    label: "U²-Net portable",
    size: 320,
  },
  /** Real-ESRGAN general x4v3 — 4× super resolution, dynamic input size. */
  upscale: {
    url: "https://huggingface.co/CoderViking/realesr-general-x4v3-onnx/resolve/main/realesr-general-x4v3.onnx",
    bytes: 4.6 * 1024 * 1024,
    label: "Real-ESRGAN general x4v3",
    scale: 4,
  },
  /** SwinIR colour denoising (σ=25) — fixed 128×128 input tiles. */
  swinir: {
    url: "https://huggingface.co/Heliosoph/swinir-onnx/resolve/main/swinir_denoising_color_25.onnx",
    bytes: 52.3 * 1024 * 1024,
    label: "SwinIR colour denoising",
    tile: 128,
  },
} as const;

export type ModelKey = keyof typeof MODELS;
type Session = import("onnxruntime-web").InferenceSession;
type Ort = typeof import("onnxruntime-web");

let ortPromise: Promise<Ort> | null = null;

async function getOrt(): Promise<Ort> {
  if (!ortPromise) {
    ortPromise = import("onnxruntime-web/wasm").then((ort) => {
      // Same-origin runtime copied by scripts/copy-ort-assets.mjs.
      ort.env.wasm.wasmPaths = "/ort/";
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.logLevel = "error";
      return ort;
    });
  }
  return ortPromise;
}

const sessions = new Map<ModelKey, Promise<Session>>();

/** Load (and memoise) a model session, reporting download progress. */
export function getSession(key: ModelKey, onProgress: LoadProgress = () => {}): Promise<Session> {
  const cached = sessions.get(key);
  if (cached) return cached;

  const promise = (async () => {
    const model = MODELS[key];
    const ort = await getOrt();
    onProgress(0, "download");

    const response = await fetch(model.url, { mode: "cors" });
    if (!response.ok) {
      throw new Error(
        `Could not download the ${model.label} model (HTTP ${response.status}). Check your connection and try again.`,
      );
    }

    const total = Number(response.headers.get("content-length")) || model.bytes;
    const reader = response.body?.getReader();
    let bytes: Uint8Array;

    if (reader) {
      const chunks: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        onProgress(Math.min(99, (received / total) * 100), "download");
      }
      bytes = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
    } else {
      bytes = new Uint8Array(await response.arrayBuffer());
    }

    onProgress(100, "init");
    return ort.InferenceSession.create(bytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
  })();

  sessions.set(key, promise);
  promise.catch(() => sessions.delete(key));
  return promise;
}

/** Run one tensor through a session; returns the first output as float32. */
export async function runOnce(session: Session, data: Float32Array, dims: number[]) {
  const ort = await getOrt();
  const feeds = { [session.inputNames[0]]: new ort.Tensor("float32", data, dims) };
  const result = await session.run(feeds);
  const output = result[session.outputNames[0]];
  if (!output) throw new Error("The model returned no output.");
  return { data: output.data as Float32Array, dims: output.dims as number[] };
}

export function canvasFor(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser could not create a 2D canvas.");
  return { canvas, ctx };
}

/** RGBA bytes → NCHW float32 in [0,1]. */
export function toNchw(data: Uint8ClampedArray, width: number, height: number): Float32Array {
  const plane = width * height;
  const out = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const p = i * 4;
    out[i] = data[p] / 255;
    out[plane + i] = data[p + 1] / 255;
    out[2 * plane + i] = data[p + 2] / 255;
  }
  return out;
}

export type TileOptions = {
  /** Model spatial input size (square). */
  tile: number;
  /** Model upscale factor; 1 for same-size models. */
  scale?: number;
  /** Pixels trimmed at each seam so tiles join invisibly. */
  overlap?: number;
  onTile?: (done: number, total: number) => void;
};

/**
 * Tile an image through a fixed-size model and stitch the results. Inputs
 * smaller than one tile are edge-padded; larger ones are split with overlap.
 * Only each tile's core is copied, so seams never show a doubled edge.
 */
export async function runTiledScaled(
  session: Session,
  source: Pixels,
  { tile, scale = 1, overlap = 0, onTile = () => {} }: TileOptions,
): Promise<Pixels> {
  const step = Math.max(1, tile - overlap * 2);
  const cols = Math.ceil(source.width / step);
  const rows = Math.ceil(source.height / step);
  const outWidth = source.width * scale;
  const outHeight = source.height * scale;
  const target = canvasFor(outWidth, outHeight);
  const plane = tile * tile;
  let done = 0;

  for (let ty = 0; ty < rows; ty++) {
    const coreY0 = ty * step;
    const coreY1 = Math.min(source.height, coreY0 + step);
    const sy = Math.max(0, Math.min(coreY0 - overlap, source.height - tile));

    for (let tx = 0; tx < cols; tx++) {
      const coreX0 = tx * step;
      const coreX1 = Math.min(source.width, coreX0 + step);
      const sx = Math.max(0, Math.min(coreX0 - overlap, source.width - tile));

      const patch = new Float32Array(3 * plane);
      for (let y = 0; y < tile; y++) {
        const row = Math.min(source.height - 1, sy + y) * source.width;
        for (let x = 0; x < tile; x++) {
          const src = (row + Math.min(source.width - 1, sx + x)) * 4;
          const dst = y * tile + x;
          patch[dst] = source.data[src] / 255;
          patch[plane + dst] = source.data[src + 1] / 255;
          patch[2 * plane + dst] = source.data[src + 2] / 255;
        }
      }

      const result = await runOnce(session, patch, [1, 3, tile, tile]);
      const outPlane = result.dims[2] * result.dims[3];
      const copyW = (coreX1 - coreX0) * scale;
      const copyH = (coreY1 - coreY0) * scale;
      const fromX = (coreX0 - sx) * scale;
      const fromY = (coreY0 - sy) * scale;
      const image = new ImageData(copyW, copyH);

      for (let y = 0; y < copyH; y++) {
        const row = (fromY + y) * result.dims[3] + fromX;
        for (let x = 0; x < copyW; x++) {
          const s = row + x;
          const d = (y * copyW + x) * 4;
          image.data[d] = result.data[s] * 255;
          image.data[d + 1] = result.data[outPlane + s] * 255;
          image.data[d + 2] = result.data[2 * outPlane + s] * 255;
          image.data[d + 3] = 255;
        }
      }

      target.ctx.putImageData(image, coreX0 * scale, coreY0 * scale);
      done += 1;
      onTile(done, rows * cols);
    }
  }

  const data = target.ctx.getImageData(0, 0, outWidth, outHeight).data;
  target.canvas.width = 0;
  return { data, width: outWidth, height: outHeight };
}
