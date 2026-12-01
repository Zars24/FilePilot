"use client";

import { AudioBufferSink } from "mediabunny";
import { Mp3Encoder } from "@breezystack/lamejs";
import { openMedia, requireAudio } from "./media";

// Audio decode/encode for the audio + video tools. Decoding goes through
// mediabunny (WebCodecs); MP3 encoding through lamejs; WAV is written by hand.
// Everything is held in memory, so decoding is capped by duration.

export const MAX_AUDIO_SECONDS = 300;

export type Pcm = { sampleRate: number; channels: Float32Array<ArrayBuffer>[] };

export async function decodeAudio(
  file: Blob,
  range?: { start?: number; end?: number },
  maxSeconds = MAX_AUDIO_SECONDS,
): Promise<Pcm> {
  const { input, duration } = await openMedia(file);
  try {
    const track = await requireAudio(input);
    const start = Math.max(0, range?.start ?? 0);
    const end = Math.min(duration, range?.end ?? duration);
    const span = end - start;
    if (!(span > 0)) throw new Error("The selected range is empty.");
    if (span > maxSeconds) {
      throw new Error(
        `This clip is longer than ${Math.round(maxSeconds / 60)} minutes. Trim it first — the whole clip is decoded into memory.`,
      );
    }

    const sink = new AudioBufferSink(track);
    let sampleRate = await track.getSampleRate();
    const channelCount = Math.min(2, await track.getNumberOfChannels());
    let channels: Pcm["channels"] = [];
    let total = 0;

    for await (const { buffer, timestamp } of sink.buffers(start, end)) {
      if (!channels.length) {
        sampleRate = buffer.sampleRate;
        total = Math.round(span * sampleRate);
        channels = Array.from({ length: channelCount }, () => new Float32Array(total));
      }
      const offset = Math.round((timestamp - start) * sampleRate);
      for (let c = 0; c < channelCount; c++) {
        const source = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
        // Clamp to the requested window: decoder packets may overhang it.
        const from = Math.max(0, -offset);
        const to = Math.min(source.length, total - offset);
        if (to <= from) continue;
        channels[c].set(source.subarray(from, to), offset + from);
      }
    }

    if (!channels.length) throw new Error("No audio samples could be decoded from this file.");
    return { sampleRate, channels };
  } finally {
    input.dispose();
  }
}

function toInt16(value: number): number {
  const clamped = value < -1 ? -1 : value > 1 ? 1 : value;
  return Math.round(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
}

// LAME only takes these rates. Anything else (96 kHz hi-res WAV, some FLAC
// rips) is resampled by the browser's own OfflineAudioContext first.
const LAME_RATES = new Set([8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000]);

async function resampleTo(pcm: Pcm, rate: number): Promise<Pcm> {
  const frames = Math.max(1, Math.ceil((pcm.channels[0].length / pcm.sampleRate) * rate));
  const source = new AudioBuffer({
    length: pcm.channels[0].length,
    sampleRate: pcm.sampleRate,
    numberOfChannels: pcm.channels.length,
  });
  pcm.channels.forEach((data, channel) => source.copyToChannel(data, channel));

  const target = new OfflineAudioContext(pcm.channels.length, frames, rate);
  const node = target.createBufferSource();
  node.buffer = source;
  node.connect(target.destination);
  node.start();

  const rendered = await target.startRendering();
  return {
    sampleRate: rate,
    channels: Array.from({ length: rendered.numberOfChannels }, (_, c) => rendered.getChannelData(c)),
  };
}

export async function encodeMp3(input: Pcm, kbps: number): Promise<Blob> {
  const pcm = LAME_RATES.has(input.sampleRate) ? input : await resampleTo(input, 48000);
  const { sampleRate, channels } = pcm;
  const channelCount = channels.length;
  const encoder = new Mp3Encoder(channelCount, sampleRate, kbps);
  const left = channels[0];
  const right = channels[1] ?? channels[0];
  const block = 1152;
  const l = new Int16Array(block);
  const r = new Int16Array(block);
  const chunks: BlobPart[] = [];

  for (let i = 0; i < left.length; i += block) {
    const n = Math.min(block, left.length - i);
    for (let j = 0; j < n; j++) {
      l[j] = toInt16(left[i + j]);
      r[j] = toInt16(right[i + j]);
    }
    const out =
      channelCount === 2
        ? encoder.encodeBuffer(l.subarray(0, n), r.subarray(0, n))
        : encoder.encodeBuffer(l.subarray(0, n));
    if (out.length) chunks.push(new Uint8Array(out));
  }

  const tail = encoder.flush();
  if (tail.length) chunks.push(new Uint8Array(tail));
  return new Blob(chunks, { type: "audio/mpeg" });
}

/** 16-bit PCM WAV. Size is known up front, so exactly one buffer is written. */
export function encodeWav(pcm: Pcm): Blob {
  const { sampleRate, channels } = pcm;
  const channelCount = channels.length;
  const frames = channels[0].length;
  const dataBytes = frames * channelCount * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  ascii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channelCount * 2, true);
  view.setUint16(32, channelCount * 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channelCount; c++) {
      view.setInt16(offset, toInt16(channels[c][i]), true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Real signal processing, not a model: an 80 Hz high-pass against rumble and
 * mains hum, then a smoothed noise gate whose threshold comes from the quietest
 * tenth of the clip. `strength` is 0-100.
 */
export function reduceNoise(pcm: Pcm, strength: number): Pcm {
  const { sampleRate, channels } = pcm;
  const floorGain = Math.max(0.02, 1 - Math.min(100, Math.max(0, strength)) / 100);

  const frameSize = 1024;
  const frameCount = Math.ceil(channels[0].length / frameSize);
  const levels = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const start = f * frameSize;
    const end = Math.min(start + frameSize, channels[0].length);
    let sum = 0;
    for (let i = start; i < end; i++) sum += channels[0][i] * channels[0][i];
    levels[f] = Math.sqrt(sum / Math.max(1, end - start));
  }

  const sorted = Float32Array.from(levels).sort();
  const noiseFloor = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const threshold = noiseFloor * 1.5;

  // One-pole coefficients: 5 ms attack, 120 ms release.
  const attack = 1 - Math.exp(-1 / (0.005 * sampleRate));
  const release = 1 - Math.exp(-1 / (0.12 * sampleRate));

  // High-pass: single-pole RC at 80 Hz.
  const rc = 1 / (2 * Math.PI * 80);
  const hp = rc / (rc + 1 / sampleRate);

  const out = channels.map((channel) => {
    const target = new Float32Array(channel.length);
    let gain = 1;
    let prevIn = 0;
    let prevOut = 0;
    for (let f = 0; f < frameCount; f++) {
      const start = f * frameSize;
      const end = Math.min(start + frameSize, channel.length);
      const want = levels[f] > threshold ? 1 : floorGain;
      for (let i = start; i < end; i++) {
        const raw = channel[i];
        const filtered = hp * (prevOut + raw - prevIn);
        prevIn = raw;
        prevOut = filtered;
        gain += (want - gain) * (want > gain ? attack : release);
        target[i] = filtered * gain;
      }
    }
    return target;
  });

  return { sampleRate, channels: out };
}
