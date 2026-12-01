"use client";

import {
  ALL_FORMATS,
  BlobSource,
  Input,
  Mp4OutputFormat,
  Quality,
  WebMOutputFormat,
  canEncodeVideo,
  type InputAudioTrack,
  type InputVideoTrack,
} from "mediabunny";

// Shared plumbing for the Batch 5 media tools. mediabunny parses containers and
// muxes output, WebCodecs does the codec work. Nothing is uploaded.

export type MediaInput = { input: Input; duration: number };

export async function openMedia(file: Blob): Promise<MediaInput> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  if (!(await input.canRead())) {
    input.dispose();
    throw new Error(
      "This file is not a media container the browser can read (MP4, MOV, WebM, MKV, MP3, WAV, OGG or FLAC).",
    );
  }
  return { input, duration: await input.computeDuration() };
}

export async function requireVideo(input: Input): Promise<InputVideoTrack> {
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error("No video track found in this file.");
  if (!(await track.canDecode())) {
    throw new Error("This browser cannot decode the video codec used here.");
  }
  return track;
}

export async function requireAudio(input: Input): Promise<InputAudioTrack> {
  const track = await input.getPrimaryAudioTrack();
  if (!track) throw new Error("No audio track found in this file.");
  if (!(await track.canDecode())) {
    throw new Error("This browser cannot decode the audio codec used here.");
  }
  return track;
}

export type VideoOutput = {
  format: Mp4OutputFormat | WebMOutputFormat;
  codec: "avc" | "vp9";
  mime: string;
  ext: string;
};

/** Container + codec this browser can actually encode. */
export async function pickVideoFormat(preferWebm = false): Promise<VideoOutput> {
  if (typeof VideoEncoder === "undefined") {
    throw new Error(
      "This browser has no WebCodecs video encoder. Chrome, Edge or Safari can write video; Firefox cannot yet.",
    );
  }
  const avc = await canEncodeVideo("avc");
  if (avc && !preferWebm) {
    return { format: new Mp4OutputFormat(), codec: "avc", mime: "video/mp4", ext: "mp4" };
  }
  if (await canEncodeVideo("vp9")) {
    return { format: new WebMOutputFormat(), codec: "vp9", mime: "video/webm", ext: "webm" };
  }
  if (avc) return { format: new Mp4OutputFormat(), codec: "avc", mime: "video/mp4", ext: "mp4" };
  throw new Error("This browser cannot encode H.264 or VP9. Try Chrome, Edge or Safari.");
}

export function quality(level: string): Quality {
  return new Quality(level === "high" ? "high" : level === "low" ? "low" : "medium");
}

export function clampRange(
  start: number,
  end: number,
  duration: number,
): { start: number; end: number } {
  const s = Math.max(0, Math.min(start, duration));
  const e = Math.max(0, Math.min(end, duration));
  if (!(e > s)) throw new Error("The end time must be greater than the start time.");
  if (e - s < 0.05) throw new Error("The selected range is shorter than 0.05 s.");
  return { start: s, end: e };
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
