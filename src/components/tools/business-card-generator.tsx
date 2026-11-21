"use client";

import { useMemo, useRef, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { ColorInput, Select, Setting } from "@/components/tools/controls";
import { ErrorNote, TextWorkbench } from "@/components/tools/text-workbench";
import { TextField } from "@/components/tools/everyday-shared";
import { CARD_H, CARD_W, buildBusinessCardSvg, businessCardPdf, type CardLayout } from "@/features/everyday/card";
import { svgToPngBlob } from "@/features/everyday/raster";
import { safeFileStem } from "@/features/everyday/format";
import { printHtml } from "@/features/everyday/print";
import { downloadBlob } from "@/components/files/result-panel";
import type { ToolMeta } from "@/features/registry";

const MAX_LOGO_BYTES = 1_500_000;

export function BusinessCardGeneratorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const copy = dict.everyday.card;
  const label = dict.tools[tool.slug];

  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [layout, setLayout] = useState<CardLayout>("classic");
  const [accent, setAccent] = useState("#7a5620");
  const [dark, setDark] = useState(false);
  const [logo, setLogo] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);

  const data = useMemo(
    () => ({ name, title, company, phone, email, website, address, logo, layout, accent, dark, placeholderName: copy.namePlaceholder }),
    [name, title, company, phone, email, website, address, logo, layout, accent, dark, copy.namePlaceholder],
  );
  const svg = useMemo(() => buildBusinessCardSvg(data), [data]);

  const pickLogo = async (file: File) => {
    setError("");
    if (!file.type.startsWith("image/")) {
      setError(copy.logoType);
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError(copy.logoTooBig);
      return;
    }
    // Keep the logo as a data URL: it never leaves the page and the SVG stays
    // self-contained, so the PNG/PDF export can render it offline.
    const reader = new FileReader();
    reader.onload = () => setLogo(typeof reader.result === "string" ? reader.result : undefined);
    reader.onerror = () => setError(copy.logoFailed);
    reader.readAsDataURL(file);
  };

  const renderPng = async () => {
    const blob = await svgToPngBlob(svg, CARD_W, CARD_H, dark ? "#15160f" : "#fbf9f4");
    if (!blob) {
      setError(dict.states.error);
      return null;
    }
    return blob;
  };

  const cardName = () => safeFileStem(name, "business-card");

  const downloadPng = async () => {
    setBusy(true);
    setError("");
    try {
      const blob = await renderPng();
      if (blob) downloadBlob(blob, `${cardName()}.png`);
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async () => {
    setBusy(true);
    setError("");
    try {
      const blob = await renderPng();
      if (!blob) return;
      const bytes = await businessCardPdf(await blob.arrayBuffer());
      downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" }), `${cardName()}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.states.error);
    } finally {
      setBusy(false);
    }
  };

  const printCard = () => {
    // 90 × 55 mm is the physical trim size, so the page box matches it and the
    // browser does not scale the artwork down.
    printHtml(
      name || "Business card",
      `<style>html,body{margin:0;padding:0}svg{display:block;width:90mm;height:55mm}</style>${svg}`,
      "@page{size:90mm 55mm;margin:0}",
    );
  };

  return (
    <TextWorkbench label={label.title}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={copy.name} value={name} onChange={setName} />
        <TextField label={copy.jobTitle} value={title} onChange={setTitle} />
        <TextField label={copy.company} value={company} onChange={setCompany} />
        <TextField label={copy.phone} type="tel" value={phone} onChange={setPhone} />
        <TextField label={copy.email} type="email" value={email} onChange={setEmail} />
        <TextField label={copy.website} type="url" value={website} onChange={setWebsite} />
        <TextField label={copy.address} value={address} onChange={setAddress} className="sm:col-span-2" />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <Setting label={copy.layout}>
          <Select
            value={layout}
            onChange={(value) => setLayout(value as CardLayout)}
            options={[
              { value: "classic", label: copy.layouts.classic },
              { value: "split", label: copy.layouts.split },
              { value: "minimal", label: copy.layouts.minimal },
            ]}
            ariaLabel={copy.layout}
          />
        </Setting>
        <ColorInput label={copy.accent} value={accent} onChange={setAccent} />
        <Setting label={copy.background}>
          <Select
            value={dark ? "dark" : "light"}
            onChange={(value) => setDark(value === "dark")}
            options={[
              { value: "light", label: copy.light },
              { value: "dark", label: copy.dark },
            ]}
            ariaLabel={copy.background}
          />
        </Setting>
        <div className="flex items-end gap-2 pb-0.5">
          <input
            ref={logoInput}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            className="sr-only"
            aria-label={copy.logo}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void pickLogo(file);
              e.target.value = "";
            }}
          />
          <Button tone="secondary" onClick={() => logoInput.current?.click()}>
            {logo ? copy.changeLogo : copy.logo}
          </Button>
          {logo && (
            <Button tone="quiet" onClick={() => setLogo(undefined)}>
              {copy.removeLogo}
            </Button>
          )}
        </div>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      <Panel className="flex flex-col items-center gap-2 p-4">
        <div
          className="w-full max-w-xl overflow-hidden rounded-[2px] border border-rule shadow-sm [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
          style={{ aspectRatio: `${CARD_W} / ${CARD_H}` }}
          // SVG is built locally from user input; every text node is XML-escaped.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="font-mono text-[11px] text-muted">{copy.sizeNote}</p>
      </Panel>

      <div className="flex flex-wrap gap-2">
        <Button tone="primary" disabled={busy} onClick={() => void downloadPng()}>
          {busy ? dict.states.loading : copy.downloadPng}
        </Button>
        <Button tone="secondary" disabled={busy} onClick={() => void downloadPdf()}>
          {copy.downloadPdf}
        </Button>
        <Button tone="secondary" onClick={printCard}>
          {copy.print}
        </Button>
      </div>

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
