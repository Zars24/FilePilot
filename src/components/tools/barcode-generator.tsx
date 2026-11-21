"use client";

import { useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { Checkbox, ColorInput, NumberInput, Select, Setting } from "@/components/tools/controls";
import { ErrorNote, TextWorkbench } from "@/components/tools/text-workbench";
import { TextField } from "@/components/tools/everyday-shared";
import { buildBarcodeSvg, type BarcodeFormat } from "@/features/everyday/barcode";
import { svgToPngBlob } from "@/features/everyday/raster";
import { safeFileStem } from "@/features/everyday/format";
import { downloadBlob } from "@/components/files/result-panel";
import type { ToolMeta } from "@/features/registry";

const FORMATS: BarcodeFormat[] = ["CODE128", "EAN13", "EAN8", "UPCA"];
const SCALE = 6;

export function BarcodeGeneratorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const copy = dict.everyday.barcode;
  const label = dict.tools[tool.slug];
  const [content, setContent] = useState("FILEPILOT-2026");
  const [format, setFormat] = useState<BarcodeFormat>("CODE128");
  const [margin, setMargin] = useState(10);
  const [barHeight, setBarHeight] = useState(80);
  const [showText, setShowText] = useState(true);
  const [dark, setDark] = useState("#15160f");
  const [light, setLight] = useState("#fbf9f4");

  const result = useMemo(
    () =>
      content.trim()
        ? buildBarcodeSvg(content, format, { margin, barHeight, showText, color: dark, background: light })
        : null,
    [content, format, margin, barHeight, showText, dark, light],
  );

  const errorText = result && !result.ok ? copy.errors[result.error] : "";
  const fileName = () => `barcode-${safeFileStem(result?.ok ? result.text : "", "code")}`;

  const downloadPng = async () => {
    if (!result?.ok) return;
    const width = (result.modules + margin * 2) * SCALE;
    const height = (barHeight + (showText ? 18 : 0)) * SCALE;
    const blob = await svgToPngBlob(result.svg, width, height, light);
    if (blob) downloadBlob(blob, `${fileName()}.png`);
  };

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <Setting label={copy.format}>
          <Select
            value={format}
            onChange={(value) => setFormat(value as BarcodeFormat)}
            options={FORMATS.map((f) => ({ value: f, label: f }))}
            ariaLabel={copy.format}
          />
        </Setting>
        <TextField
          label={copy.content}
          value={content}
          onChange={setContent}
          className="w-64 font-mono text-xs"
          placeholder="123456789012"
        />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <NumberInput label={copy.barHeight} value={barHeight} min={20} max={300} onChange={setBarHeight} />
        <NumberInput label={copy.margin} value={margin} min={0} max={30} onChange={setMargin} />
        <ColorInput label={copy.dark} value={dark} onChange={setDark} />
        <ColorInput label={copy.light} value={light} onChange={setLight} />
        <div className="flex items-end pb-2">
          <Checkbox label={copy.showText} checked={showText} onChange={setShowText} />
        </div>
      </div>

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>

      {errorText && <ErrorNote>{errorText}</ErrorNote>}

      {result?.ok && (
        <>
          <Panel className="flex flex-col items-center gap-3 p-5">
            <div
              className="w-full max-w-md overflow-hidden rounded-[2px] border border-rule [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
              style={{ background: light }}
              // The SVG is generated locally from the module matrix, no external input.
              dangerouslySetInnerHTML={{ __html: result.svg }}
            />
            <p className="font-mono text-[11px] text-muted">
              {format} · {result.text} · {result.modules} modules
              {result.checksumAdded ? ` · ${copy.checksumAdded}` : ""}
            </p>
          </Panel>

          <div className="flex flex-wrap gap-2">
            <Button tone="primary" onClick={() => void downloadPng()}>
              {dict.everyday.downloadPng}
            </Button>
            <Button
              tone="secondary"
              onClick={() => downloadBlob(new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" }), `${fileName()}.svg`)}
            >
              {dict.everyday.downloadSvg}
            </Button>
          </div>
        </>
      )}
    </TextWorkbench>
  );
}
