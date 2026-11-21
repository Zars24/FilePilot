"use client";

import { useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { TextWorkbench } from "@/components/tools/text-workbench";
import { DocumentActions, DocumentPreview, TextField } from "@/components/tools/everyday-shared";
import { resumeBlocks, type ResumeData, type ResumeEntry } from "@/features/everyday/documents";
import { safeFileStem } from "@/features/everyday/format";
import type { ToolMeta } from "@/features/registry";

let entrySeq = 0;

function newEntry(): ResumeEntry {
  entrySeq += 1;
  return { id: `entry-${entrySeq}`, title: "", subtitle: "", start: "", end: "", details: "" };
}

type SectionKey = "experience" | "education" | "projects" | "certifications";

export function ResumeBuilderTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const copy = dict.everyday.resume;
  const label = dict.tools[tool.slug];

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [contact, setContact] = useState("");
  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState("");
  const [languages, setLanguages] = useState("");
  const [sections, setSections] = useState<Record<SectionKey, ResumeEntry[]>>(() => ({
    experience: [newEntry()],
    education: [newEntry()],
    projects: [],
    certifications: [],
  }));

  const data: ResumeData = useMemo(
    () => ({ name, headline, contact, summary, skills, languages, ...sections }),
    [name, headline, contact, summary, skills, languages, sections],
  );
  const blocks = useMemo(() => resumeBlocks(data), [data]);

  const updateEntry = (key: SectionKey, id: string, patch: Partial<ResumeEntry>) => {
    setSections((current) => ({
      ...current,
      [key]: current[key].map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    }));
  };

  const move = (key: SectionKey, index: number, delta: number) => {
    setSections((current) => {
      const list = [...current[key]];
      const target = index + delta;
      if (target < 0 || target >= list.length) return current;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...current, [key]: list };
    });
  };

  const sectionLabels: Record<SectionKey, string> = {
    experience: copy.experience,
    education: copy.education,
    projects: copy.projects,
    certifications: copy.certifications,
  };

  return (
    <TextWorkbench label={label.title}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={copy.name} value={name} onChange={setName} />
        <TextField label={copy.headline} value={headline} onChange={setHeadline} />
        <TextField label={copy.contact} value={contact} onChange={setContact} hint={copy.contactHint} className="sm:col-span-2" />
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">{copy.summary}</span>
        <textarea
          value={summary}
          rows={4}
          onChange={(e) => setSummary(e.target.value)}
          className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink"
        />
      </label>

      {(Object.keys(sectionLabels) as SectionKey[]).map((key) => (
        <div key={key} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-ink">{sectionLabels[key]}</span>
            <Button
              tone="secondary"
              onClick={() => setSections((current) => ({ ...current, [key]: [...current[key], newEntry()] }))}
            >
              + {copy.addEntry}
            </Button>
          </div>

          {sections[key].map((entry, index) => (
            <Panel key={entry.id} className="flex flex-col gap-3 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label={copy.entryTitle}
                  value={entry.title}
                  onChange={(value) => updateEntry(key, entry.id, { title: value })}
                />
                <TextField
                  label={copy.entrySubtitle}
                  value={entry.subtitle}
                  onChange={(value) => updateEntry(key, entry.id, { subtitle: value })}
                />
                <TextField
                  label={copy.start}
                  value={entry.start}
                  onChange={(value) => updateEntry(key, entry.id, { start: value })}
                  placeholder="2021"
                />
                <TextField
                  label={copy.end}
                  value={entry.end}
                  onChange={(value) => updateEntry(key, entry.id, { end: value })}
                  placeholder="Present"
                />
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">{copy.details}</span>
                <textarea
                  value={entry.details}
                  rows={3}
                  onChange={(e) => updateEntry(key, entry.id, { details: e.target.value })}
                  className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button tone="quiet" disabled={index === 0} onClick={() => move(key, index, -1)}>
                  ↑ {copy.moveUp}
                </Button>
                <Button tone="quiet" disabled={index === sections[key].length - 1} onClick={() => move(key, index, 1)}>
                  ↓ {copy.moveDown}
                </Button>
                <Button
                  tone="quiet"
                  onClick={() =>
                    setSections((current) => ({ ...current, [key]: current[key].filter((e) => e.id !== entry.id) }))
                  }
                >
                  {copy.removeEntry}
                </Button>
              </div>
            </Panel>
          ))}
        </div>
      ))}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{copy.skills}</span>
          <textarea
            value={skills}
            rows={3}
            onChange={(e) => setSkills(e.target.value)}
            placeholder={copy.skillsHint}
            className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{copy.languages}</span>
          <textarea
            value={languages}
            rows={3}
            onChange={(e) => setLanguages(e.target.value)}
            placeholder={copy.languagesHint}
            className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium text-ink">{copy.preview}</span>
        <DocumentPreview blocks={blocks} />
      </div>

      <DocumentActions blocks={blocks} filename={`${safeFileStem(name, "resume")}.pdf`} title={name || "Resume"} />
    </TextWorkbench>
  );
}
