"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting, Select, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { containerFor, describeTags, readTags, writeTags, type TagContainer } from "@/features/media/tags";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/flac",
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/aac",
  "audio/webm",
];

const CONTAINERS: { value: TagContainer; label: string }[] = [
  { value: "mp3", label: "MP3 (ID3v2)" },
  { value: "m4a", label: "M4A / MP4" },
  { value: "flac", label: "FLAC (Vorbis comment)" },
  { value: "ogg", label: "OGG" },
  { value: "wav", label: "WAV" },
  { value: "webm", label: "WebM" },
];

type Fields = {
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  genre: string;
  year: string;
  track: string;
  comment: string;
};

const EMPTY: Fields = {
  title: "",
  artist: "",
  album: "",
  albumArtist: "",
  genre: "",
  year: "",
  track: "",
  comment: "",
};

export function AudioMetadataTool({ tool }: { tool: ToolMeta }) {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [current, setCurrent] = useState<{ key: string; value: string }[]>([]);
  const [container, setContainer] = useState<TagContainer>("mp3");

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      setContainer(containerFor(first.name, first.type));
      const tags = await readTags(first);
      setCurrent(describeTags(tags));
      setFields({
        title: tags.title ?? "",
        artist: tags.artist ?? "",
        album: tags.album ?? "",
        albumArtist: tags.albumArtist ?? "",
        genre: tags.genre ?? "",
        year: tags.date ? String(tags.date.getUTCFullYear()) : "",
        track: tags.trackNumber ? String(tags.trackNumber) : "",
        comment: tags.comment ?? "",
      });
    } catch {
      setCurrent([]);
      setFields(EMPTY);
    }
  }, []);

  const set = (key: keyof Fields) => (value: string) => setFields((prev) => ({ ...prev, [key]: value }));

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      const year = Number.parseInt(fields.year, 10);
      const track = Number.parseInt(fields.track, 10);
      const tags = {
        title: fields.title || undefined,
        artist: fields.artist || undefined,
        album: fields.album || undefined,
        albumArtist: fields.albumArtist || undefined,
        genre: fields.genre || undefined,
        comment: fields.comment || undefined,
        trackNumber: Number.isFinite(track) && track > 0 ? track : undefined,
        date: Number.isFinite(year) && year > 1000 ? new Date(Date.UTC(year, 0, 1)) : undefined,
      };

      for (const [i, file] of files.entries()) {
        onProgress(file.name, (i / files.length) * 100);
        const written = await writeTags(file, tags, container);
        results.push({
          name: `${baseName(file.name)}-tagged.${written.ext}`,
          blob: written.blob,
          mime: written.mime,
        });
        onProgress(file.name, ((i + 1) / files.length) * 100);
      }
      return results;
    },
    [fields, container],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={AUDIO_TYPES}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.audioBytes}
      process={process}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          <p className="text-xs leading-relaxed text-muted">
            Tags are rewritten by copying the audio stream, so the sound is not re-encoded and nothing is lost.
          </p>

          {current.length > 0 && (
            <div className="rounded-xs border border-rule bg-surface/60 p-3">
              <p className="mb-1.5 font-mono text-meta uppercase tracking-[0.14em] text-muted">Current tags</p>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
                {current.map((row) => (
                  <div key={row.key} className="contents">
                    <dt className="text-muted">{row.key}</dt>
                    <dd className="truncate text-ink" title={row.value}>
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <Setting label="Title">
            <Field value={fields.title} onChange={set("title")} />
          </Setting>
          <Setting label="Artist">
            <Field value={fields.artist} onChange={set("artist")} />
          </Setting>
          <Setting label="Album">
            <Field value={fields.album} onChange={set("album")} />
          </Setting>
          <Setting label="Album artist">
            <Field value={fields.albumArtist} onChange={set("albumArtist")} />
          </Setting>
          <Setting label="Genre">
            <Field value={fields.genre} onChange={set("genre")} />
          </Setting>
          <div className="grid grid-cols-2 gap-3">
            <Setting label="Year">
              <Field value={fields.year} onChange={set("year")} inputMode="numeric" />
            </Setting>
            <Setting label="Track">
              <Field value={fields.track} onChange={set("track")} inputMode="numeric" />
            </Setting>
          </div>
          <Setting label="Comment">
            <Field value={fields.comment} onChange={set("comment")} />
          </Setting>
          <Setting label="Write as">
            <Select value={container} onChange={(value) => setContainer(value as TagContainer)} options={CONTAINERS} />
          </Setting>
        </div>
      }
    />
  );
}

function Field({
  value,
  onChange,
  inputMode,
}: {
  value: string;
  onChange: (value: string) => void;
  inputMode?: "numeric" | "text";
}) {
  return (
    <input
      type="text"
      value={value}
      inputMode={inputMode}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 w-full rounded-xs border border-rule bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-accent-text sm:min-h-9"
    />
  );
}
