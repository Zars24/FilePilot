// Campus guideline presets. Values follow the common Indonesian academic
// conventions (A4, Times New Roman 12, 1.5 spacing, 4/4/3/3 cm margins for
// theses). They are starting points, not rules - every field stays editable and
// a custom guideline can override any of them.
import type { AcademicSettings } from "./academic-format";

export type PresetId = "makalah" | "skripsi" | "tesis" | "disertasi" | "laporan" | "jurnal";

const base: AcademicSettings = {
  margins: { top: 3, right: 3, bottom: 3, left: 4 },
  fontFamily: "Times New Roman",
  bodySize: 12,
  lineSpacing: 1.5,
  align: "both",
  firstLineIndent: 1.25,
  headings: [
    { bold: true, allCaps: true, sizePt: 14, align: "center", spaceBefore: 0, spaceAfter: 18 },
    { bold: true, allCaps: false, sizePt: 12, align: "left", spaceBefore: 12, spaceAfter: 6 },
    { bold: true, allCaps: false, sizePt: 12, align: "left", spaceBefore: 10, spaceAfter: 4 },
  ],
  numbering: true,
  pageNumbers: true,
  pageNumberPosition: "bottom-center",
  header: false,
  headerText: "",
  toc: true,
};

export const presets: Record<PresetId, { label: string; note: string; settings: AcademicSettings }> = {
  makalah: {
    label: "Makalah",
    note: "A4, Times New Roman 12, 1.5 spacing, chapter numbering.",
    settings: { ...base },
  },
  skripsi: {
    label: "Skripsi",
    note: "A4, margins 4/3/3/3 cm, Times New Roman 12, 1.5 spacing, table of contents.",
    settings: { ...base, margins: { top: 4, right: 3, bottom: 3, left: 4 } },
  },
  tesis: {
    label: "Tesis",
    note: "Same as Skripsi with double line spacing.",
    settings: { ...base, margins: { top: 4, right: 3, bottom: 3, left: 4 }, lineSpacing: 2 },
  },
  disertasi: {
    label: "Disertasi",
    note: "A4, double spacing, 4 cm top and left margins.",
    settings: { ...base, margins: { top: 4, right: 3, bottom: 3, left: 4 }, lineSpacing: 2 },
  },
  laporan: {
    label: "Laporan",
    note: "A4, 3 cm margins, Times New Roman 12, 1.5 spacing, no header.",
    settings: { ...base, margins: { top: 3, right: 3, bottom: 3, left: 4 }, numbering: false },
  },
  jurnal: {
    label: "Jurnal",
    note: "A4, 2.5 cm margins, Times New Roman 11, single spacing, no chapter numbering.",
    settings: {
      ...base,
      margins: { top: 2.5, right: 2.5, bottom: 2.5, left: 2.5 },
      bodySize: 11,
      lineSpacing: 1.15,
      firstLineIndent: 0.5,
      headings: [
        { bold: true, allCaps: false, sizePt: 12, align: "center", spaceBefore: 12, spaceAfter: 6 },
        { bold: true, allCaps: false, sizePt: 11, align: "left", spaceBefore: 10, spaceAfter: 4 },
        { bold: true, allCaps: false, sizePt: 11, align: "left", spaceBefore: 8, spaceAfter: 4 },
      ],
      numbering: false,
      toc: false,
    },
  },
};

export const presetOptions = (Object.keys(presets) as PresetId[]).map((id) => ({
  value: id,
  label: presets[id].label,
}));

export function cloneSettings(settings: AcademicSettings): AcademicSettings {
  return {
    ...settings,
    margins: { ...settings.margins },
    headings: settings.headings.map((h) => ({ ...h })) as AcademicSettings["headings"],
  };
}