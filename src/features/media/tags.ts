"use client";

import {
  BufferTarget,
  Conversion,
  FlacOutputFormat,
  Mp3OutputFormat,
  Mp4OutputFormat,
  OggOutputFormat,
  Output,
  WavOutputFormat,
  WebMOutputFormat,
  type MetadataTags,
} from "mediabunny";
import { openMedia } from "./media";

// Tag-only edits: the encoded streams are copied straight through, so editing a
// title never re-encodes the audio and never loses quality.

export type TagContainer = "mp3" | "m4a" | "flac" | "ogg" | "wav" | "webm";

export type TaggedFile = { blob: Blob; mime: string; ext: string };

const CONTAINERS: Record<TagContainer, { mime: string; ext: string; format: () => OutputFormat }> = {
  mp3: { mime: "audio/mpeg", ext: "mp3", format: () => new Mp3OutputFormat() },
  m4a: { mime: "audio/mp4", ext: "m4a", format: () => new Mp4OutputFormat() },
  flac: { mime: "audio/flac", ext: "flac", format: () => new FlacOutputFormat() },
  ogg: { mime: "audio/ogg", ext: "ogg", format: () => new OggOutputFormat() },
  wav: { mime: "audio/wav", ext: "wav", format: () => new WavOutputFormat() },
  webm: { mime: "audio/webm", ext: "webm", format: () => new WebMOutputFormat() },
};

type OutputFormat = InstanceType<
  | typeof Mp3OutputFormat
  | typeof Mp4OutputFormat
  | typeof FlacOutputFormat
  | typeof OggOutputFormat
  | typeof WavOutputFormat
  | typeof WebMOutputFormat
>;

/** Container to write the edited tags back into, based on the source file. */
export function containerFor(name: string, type: string): TagContainer {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "mp3" || type.includes("mpeg")) return "mp3";
  if (ext === "flac" || type.includes("flac")) return "flac";
  if (["ogg", "oga", "opus"].includes(ext) || type.includes("ogg")) return "ogg";
  if (["m4a", "aac", "mp4"].includes(ext) || type.includes("mp4")) return "m4a";
  if (ext === "webm" || type.includes("webm")) return "webm";
  if (ext === "wav" || type.includes("wav")) return "wav";
  return "mp3";
}

/** Read the descriptive tags a media file already carries. */
export async function readTags(file: Blob): Promise<MetadataTags> {
  const { input } = await openMedia(file);
  try {
    return await input.getMetadataTags();
  } finally {
    input.dispose();
  }
}

/** Rewrite tags in place (stream copy, no re-encode). */
export async function writeTags(file: Blob, tags: MetadataTags, container: TagContainer): Promise<TaggedFile> {
  const spec = CONTAINERS[container];
  const { input } = await openMedia(file);
  try {
    const output = new Output({ format: spec.format(), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input,
      output,
      copy: { mode: "forced" },
      tags,
      showWarnings: false,
    });

    // `copy: forced` discards tracks it cannot copy instead of re-encoding them,
    // so an empty output is possible: treat "nothing survived" as a failure.
    if (!conversion.isValid || conversion.utilizedTracks.length === 0) {
      const reason = conversion.discardedTracks[0]?.reason;
      throw new Error(
        reason === "no_encodable_target_codec"
          ? `A ${container.toUpperCase()} file cannot hold this track's codec.`
          : "The audio stream cannot be copied into the chosen container.",
      );
    }

    await conversion.execute();
    const buffer = (output.target as BufferTarget).buffer;
    if (!buffer) throw new Error("The writer produced no data.");
    return { blob: new Blob([buffer], { type: spec.mime }), mime: spec.mime, ext: spec.ext };
  } finally {
    input.dispose();
  }
}

/** Human-readable tag rows for the editor's "current tags" list. */
export function describeTags(tags: MetadataTags): { key: string; value: string }[] {
  const rows: { key: string; value: string }[] = [];
  const add = (key: string, value: unknown) => {
    if (value === undefined || value === null || value === "") return;
    rows.push({ key, value: value instanceof Date ? value.toISOString().slice(0, 10) : String(value) });
  };
  add("Title", tags.title);
  add("Artist", tags.artist);
  add("Album", tags.album);
  add("Album artist", tags.albumArtist);
  add("Genre", tags.genre);
  add("Date", tags.date);
  add("Track", tags.trackNumber);
  add("Comment", tags.comment);
  return rows;
}
