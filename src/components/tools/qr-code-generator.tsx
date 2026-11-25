"use client";

import { useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { buildQrSvg, type QrEcc } from "@/features/data/qr";
import { downloadBlob } from "@/components/files/result-panel";
import { Checkbox, ColorInput, NumberInput, Select } from "@/components/tools/controls";
import { ErrorNote, TextArea, TextWorkbench } from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const DOWNLOAD_SIZE = 1024;

export function QrCodeGeneratorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("https://example.com");
  const [ecc, setEcc] = useState<QrEcc>("M");
  const [margin, setMargin] = useState(4);
  const [dark, setDark] = useState("#15160f");
  const [light, setLight] = useState("#fbf9f4");
  const [transparent, setTransparent] = useState(false);

  const result = useMemo(
    () => (text.trim() ? buildQrSvg(text, { ecc, margin, dark, light: transparent ? "none" : light }) : null),
    [text, ecc, margin, dark, light, transparent],
  );

  const download = async (format: "svg" | "png") => {
    if (!result?.ok) return;
    if (format === "svg") {
      downloadBlob(new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" }), "qr-code.svg");
      return;
    }
    // Rasterise the SVG at a fixed high resolution so the PNG is print-worthy.
    const image = new Image();
    image.src = result.dataUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = DOWNLOAD_SIZE;
    canvas.height = DOWNLOAD_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (!transparent) {
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, DOWNLOAD_SIZE, DOWNLOAD_SIZE);
    }
    ctx.drawImage(image, 0, 0, DOWNLOAD_SIZE, DOWNLOAD_SIZE);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, "qr-code.png");
    }, "image/png");
  };

  return (
    <TextWorkbench label={label.title}>
      <TextArea
        label="Content (URL or text)"
        value={text}
        onChange={setText}
        rows={4}
        mono={false}
        invalid={result !== null && !result.ok}
        placeholder="https://example.com"
      />

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Error correction")}</span>
          <Select
            value={ecc}
            onChange={(value) => setEcc(value as QrEcc)}
            options={[
              { value: "L", label: "L — 7% recoverable" },
              { value: "M", label: "M — 15% (default)" },
              { value: "Q", label: "Q — 25%" },
              { value: "H", label: "H — 30%, best for logos" },
            ]}
            ariaLabel="Error correction level"
          />
        </label>
        <NumberInput label="Margin (modules)" value={margin} min={0} max={10} onChange={setMargin} />
        <ColorInput label="Dark" value={dark} onChange={setDark} />
        <ColorInput label="Light" value={light} onChange={setLight} />
        <Checkbox label="Transparent background" checked={transparent} onChange={setTransparent} />
      </div>

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      {result?.ok && (
        <>
          <Panel className="flex flex-col items-center gap-3 p-5">
            <div
              className="w-full max-w-xs overflow-hidden rounded-xs border border-rule"
              style={{ background: transparent ? "transparent" : light }}
              // The SVG is generated locally from a module matrix, no external input.
              dangerouslySetInnerHTML={{ __html: result.svg }}
            />
            <p className="font-mono text-meta text-muted">
              {result.modules} × {result.modules} modules · {ecc} · {text.trim().length} characters
            </p>
          </Panel>

          <div className="flex flex-wrap gap-2">
            <Button tone="primary" onClick={() => void download("png")}>
              {translateLabel(dict, "Download PNG (1024 px)")}
            </Button>
            <Button tone="secondary" onClick={() => void download("svg")}>
              {translateLabel(dict, "Download SVG")}
            </Button>
          </div>

          <p className="text-xs text-muted">
            {translateLabel(
              dict,
              "Keep the margin and contrast high: a QR code with a dark background or a tiny quiet zone often fails to scan. Everything is generated on this page.",
            )}
          </p>
        </>
      )}
    </TextWorkbench>
  );
}