"use client";

import {
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Conversion,
  Output,
  type Quality,
} from "mediabunny";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { decompressFrames, parseGIF } from "gifuct-js";
import { loadImage } from "@/features/image/canvas";
import { openMedia, pickVideoFormat, quality, requireVideo } from "./media";

// Video and GIF work for the Batch 5 tools. Video decoding/encoding goes through
// WebCodecs via mediabunny; GIF frames are quantised with gifenc and decoded with
// gifuct-js. Everything stays in the tab.

export type Progress = (percent: number) => void;

type CanvasLike = HTMLCanvasElement | OffscreenCanvas;

function makeCanvas(width: number, height: number): {
  canvas: CanvasLike;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
} {
  const canvas =
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(width, height)
      : Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d") as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) throw new Error("The browser could not create a 2D canvas context.");
  return { canvas, ctx };
}

function releaseCanvas(canvas: CanvasLike) {
  canvas.width = 0;
  canvas.height = 0;
}

export type VideoInfo = {
  duration: number;
  width: number;
  height: number;
  fps: number;
};

export async function probeVideo(file: Blob): Promise<VideoInfo> {
  const { input, duration } = await openMedia(file);
  try {
    const track = await requireVideo(input);
    const width = await track.getDisplayWidth();
    const height = await track.getDisplayHeight();
    const stats = await track.computePacketStats(120);
    const fps = Number.isFinite(stats.averagePacketRate) ? stats.averagePacketRate : 30;
    return { duration, width, height, fps: Math.max(1, Math.round(fps * 100) / 100) };
  } finally {
    input.dispose();
  }
}

export type TranscodeOptions = {
  start?: number;
  end?: number;
  /** Output width; height follows the aspect ratio when omitted. */
  width?: number;
  height?: number;
  quality?: "low" | "medium" | "high";
  frameRate?: number;
  format?: "mp4" | "webm";
  audio?: boolean;
};

export type Transcoded = { blob: Blob; mime: string; ext: string };

/** Re-encode (or stream-copy) a video with an optional trim, resize and FPS change. */
export async function transcodeVideo(
  file: Blob,
  opts: TranscodeOptions,
  onProgress: Progress = () => {},
): Promise<Transcoded> {
  const { input } = await openMedia(file);
  try {
    const target = await pickVideoFormat(opts.format === "webm");
    const output = new Output({ format: target.format, target: new BufferTarget() });
    const q: Quality = quality(opts.quality ?? "medium");

    const conversion = await Conversion.init({
      input,
      output,
      video: {
        codec: target.codec,
        quality: q,
        ...(opts.width ? { width: opts.width } : {}),
        ...(opts.height ? { height: opts.height } : {}),
        ...(opts.frameRate ? { frameRate: opts.frameRate } : {}),
      },
      audio: opts.audio === false ? { discard: true } : { quality: q },
      trim: { start: opts.start ?? 0, end: opts.end },
      showWarnings: false,
    });

    if (!conversion.isValid) {
      const reason = conversion.discardedTracks[0]?.reason;
      throw new Error(
        reason === "no_encodable_target_codec"
          ? "This browser cannot encode the video codec needed for the output."
          : "This file cannot be converted in this browser.",
      );
    }

    conversion.onProgress = (progress) => onProgress(progress * 100);
    await conversion.execute();

    const buffer = (output.target as BufferTarget).buffer;
    if (!buffer) throw new Error("The encoder produced no data.");
    return { blob: new Blob([buffer], { type: target.mime }), mime: target.mime, ext: target.ext };
  } finally {
    input.dispose();
  }
}

export type GifFromVideoOptions = {
  start?: number;
  end?: number;
  fps: number;
  width: number;
  maxColors: number;
};

export const MAX_GIF_FRAMES = 400;

/** Render a video range to an animated GIF at a fixed frame rate. */
export async function videoToGif(
  file: Blob,
  opts: GifFromVideoOptions,
  onProgress: Progress = () => {},
): Promise<Blob> {
  const { input, duration } = await openMedia(file);
  try {
    const track = await requireVideo(input);
    const start = Math.max(0, opts.start ?? 0);
    const end = Math.min(duration, opts.end ?? duration);
    const span = end - start;
    if (!(span > 0.02)) throw new Error("Pick a range longer than 0.02 s.");

    const fps = Math.max(1, Math.min(30, opts.fps));
    const frameCount = Math.floor(span * fps);
    if (frameCount < 1) throw new Error("The range is too short for the chosen frame rate.");
    if (frameCount > MAX_GIF_FRAMES) {
      throw new Error(
        `That range needs ${frameCount} frames. Shorten it or lower the frame rate — the limit is ${MAX_GIF_FRAMES}.`,
      );
    }

    const width = Math.max(16, Math.round(opts.width));
    const sink = new CanvasSink(track, { width, fit: "contain" });
    const timestamps = Array.from({ length: frameCount }, (_, i) => start + i / fps);

    const gif = GIFEncoder();
    const delay = Math.round(1000 / fps);
    let index = 0;

    for await (const frame of sink.canvasesAtTimestamps(timestamps)) {
      if (!frame) continue;
      const { canvas, ctx } = makeCanvas(frame.canvas.width, frame.canvas.height);
      ctx.drawImage(frame.canvas as CanvasImageSource, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const palette = quantize(data, opts.maxColors, { format: "rgb565" });
      const indexed = applyPalette(data, palette, "rgb565");
      gif.writeFrame(indexed, canvas.width, canvas.height, {
        palette,
        delay,
        repeat: 0,
        first: index === 0,
      });
      releaseCanvas(canvas);
      index += 1;
      onProgress((index / frameCount) * 100);
    }

    if (index === 0) throw new Error("No frames could be decoded from this video.");
    gif.finish();
    return new Blob([gif.bytesView() as unknown as BlobPart], { type: "image/gif" });
  } finally {
    input.dispose();
  }
}

export type DecodedGif = { width: number; height: number; frames: { canvas: CanvasLike; delay: number }[] };

/** Every frame is kept as a full-size canvas, so cap the total pixel budget. */
const MAX_GIF_PIXELS = 25_000_000;

export type GifInfo = { width: number; height: number; frames: number; fps: number };

/** Header-only read: size, frame count and rate, without compositing anything. */
export async function gifInfo(file: Blob): Promise<GifInfo> {
  const parsed = parseGIF(await file.arrayBuffer());
  let frames = 0;
  let delayCs = 10; // gifuct keeps GCE delays in hundredths of a second
  for (const frame of parsed.frames) {
    if (!("gce" in frame)) continue;
    if (frames === 0) delayCs = frame.gce.delay || 10;
    frames += 1;
  }
  if (frames === 0) throw new Error("No frames found in this GIF.");
  return {
    width: parsed.lsd.width,
    height: parsed.lsd.height,
    frames,
    fps: Math.max(1, Math.round(100 / delayCs)),
  };
}

/** Decode every frame of a GIF, composited onto a full-size canvas. */
export async function decodeGif(file: Blob): Promise<DecodedGif> {
  const parsed = parseGIF(await file.arrayBuffer());
  const frames = decompressFrames(parsed, true);
  if (!frames.length) throw new Error("No frames found in this GIF.");

  const width = parsed.lsd.width;
  const height = parsed.lsd.height;
  const pixels = width * height * frames.length;
  if (pixels > MAX_GIF_PIXELS) {
    throw new Error(
      `This GIF is ${frames.length} frames at ${width}×${height}. Compositing it would need about ${Math.round(pixels / 1e6)} megapixels of canvases; scale it down or split it first.`,
    );
  }
  const { canvas, ctx } = makeCanvas(width, height);
  const out: DecodedGif["frames"] = [];
  // Disposal handling needs the previous frame's box and, for disposal 3, what
  // was underneath it before that frame was drawn.
  let prevBox: { x: number; y: number; w: number; h: number } | null = null;
  let prevDisposal = 1;
  let prevUnder: ImageData | null = null;

  for (const frame of frames) {
    if (prevBox && prevDisposal === 2) {
      ctx.clearRect(prevBox.x, prevBox.y, prevBox.w, prevBox.h);
    } else if (prevDisposal === 3 && prevUnder) {
      ctx.putImageData(prevUnder, 0, 0);
    }

    const under = prevDisposal === 3 || frame.disposalType === 3 ? ctx.getImageData(0, 0, width, height) : null;

    const patch = makeCanvas(frame.dims.width, frame.dims.height);
    patch.ctx.putImageData(
      new ImageData(new Uint8ClampedArray(frame.patch), frame.dims.width, frame.dims.height),
      0,
      0,
    );
    ctx.drawImage(patch.canvas as CanvasImageSource, frame.dims.left, frame.dims.top);
    releaseCanvas(patch.canvas);

    const shot = makeCanvas(width, height);
    shot.ctx.drawImage(canvas as CanvasImageSource, 0, 0);
    out.push({ canvas: shot.canvas, delay: Math.max(20, frame.delay || 100) });

    prevBox = { x: frame.dims.left, y: frame.dims.top, w: frame.dims.width, h: frame.dims.height };
    prevDisposal = frame.disposalType;
    prevUnder = under;
  }

  releaseCanvas(canvas);
  return { width, height, frames: out };
}

/** Re-encode a GIF with fewer colours, a smaller size and/or a lower frame rate. */
export async function compressGif(
  file: Blob,
  opts: { width: number; maxColors: number; fps?: number },
  onProgress: Progress = () => {},
): Promise<Blob> {
  const decoded = await decodeGif(file);
  const scale = Math.min(1, opts.width / decoded.width);
  const width = Math.max(8, Math.round(decoded.width * scale));
  const height = Math.max(8, Math.round(decoded.height * scale));
  const step = opts.fps
    ? Math.max(1, Math.ceil(1000 / opts.fps / Math.max(20, decoded.frames[0].delay)))
    : 1;

  const gif = GIFEncoder();
  let index = 0;
  let source = 0;

  for (const frame of decoded.frames) {
    const isKept = source % step === 0;
    source += 1;
    if (!isKept) continue;

    const { canvas, ctx } = makeCanvas(width, height);
    ctx.drawImage(frame.canvas as CanvasImageSource, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    const palette = quantize(data, opts.maxColors, { format: "rgb565" });
    const indexed = applyPalette(data, palette, "rgb565");
    gif.writeFrame(indexed, width, height, {
      palette,
      delay: Math.round(frame.delay * step),
      repeat: 0,
      first: index === 0,
    });
    releaseCanvas(canvas);
    index += 1;
    onProgress((source / decoded.frames.length) * 100);
  }

  decoded.frames.forEach((f) => releaseCanvas(f.canvas));
  gif.finish();
  return new Blob([gif.bytesView() as unknown as BlobPart], { type: "image/gif" });
}

/** Encode decoded GIF frames into an MP4 (or WebM when H.264 is unavailable). */
export async function gifToVideo(file: Blob, onProgress: Progress = () => {}): Promise<Transcoded> {
  const decoded = await decodeGif(file);
  const target = await pickVideoFormat();
  const output = new Output({ format: target.format, target: new BufferTarget() });
  const { canvas, ctx } = makeCanvas(decoded.width, decoded.height);
  const source = new CanvasSource(canvas, { codec: target.codec, quality: quality("high") });
  // No `frameRate` metadata: GIF delays are irregular, so keeping the real
  // timestamps preserves the animation's timing instead of snapping it.
  output.addVideoTrack(source);
  await output.start();

  let time = 0;
  for (const [i, frame] of decoded.frames.entries()) {
    const duration = frame.delay / 1000;
    ctx.clearRect(0, 0, decoded.width, decoded.height);
    ctx.drawImage(frame.canvas as CanvasImageSource, 0, 0);
    await source.add(time, duration);
    time += duration;
    onProgress(((i + 1) / decoded.frames.length) * 100);
  }

  await output.finalize();
  releaseCanvas(canvas);
  decoded.frames.forEach((f) => releaseCanvas(f.canvas));

  const buffer = (output.target as BufferTarget).buffer;
  if (!buffer) throw new Error("The encoder produced no data.");
  return { blob: new Blob([buffer], { type: target.mime }), mime: target.mime, ext: target.ext };
}

export type GifFromImagesOptions = {
  width: number;
  delay: number;
  maxColors: number;
  /** Fit each image inside a square frame instead of using the first image's size. */
  square?: boolean;
};

/** Build an animated GIF from a list of still images. */
export async function imagesToGif(
  files: File[],
  opts: GifFromImagesOptions,
  onProgress: Progress = () => {},
): Promise<Blob> {
  const gif = GIFEncoder();
  let size: { width: number; height: number } | null = null;

  for (const [i, file] of files.entries()) {
    const image = await loadImage(file);
    const natural = { width: image.width, height: image.height };
    if (!size) {
      const scale = Math.min(1, opts.width / natural.width);
      size = opts.square
        ? { width: Math.round(opts.width), height: Math.round(opts.width) }
        : { width: Math.round(natural.width * scale), height: Math.round(natural.height * scale) };
    }

    const { canvas, ctx } = makeCanvas(size.width, size.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
    if (opts.square) {
      const scale = Math.min(size.width / natural.width, size.height / natural.height);
      const w = natural.width * scale;
      const h = natural.height * scale;
      ctx.drawImage(image as CanvasImageSource, (size.width - w) / 2, (size.height - h) / 2, w, h);
    } else {
      ctx.drawImage(image as CanvasImageSource, 0, 0, size.width, size.height);
    }

    const data = ctx.getImageData(0, 0, size.width, size.height).data;
    const palette = quantize(data, opts.maxColors, { format: "rgb565" });
    const indexed = applyPalette(data, palette, "rgb565");
    gif.writeFrame(indexed, size.width, size.height, {
      palette,
      delay: opts.delay,
      repeat: 0,
      first: i === 0,
    });
    releaseCanvas(canvas);
    onProgress(((i + 1) / files.length) * 100);
  }

  gif.finish();
  return new Blob([gif.bytesView() as unknown as BlobPart], { type: "image/gif" });
}
