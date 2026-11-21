// Document builders for the invoice, receipt and resume tools. Each returns the
// shared DocBlock model, so the existing `blocksToPdf` writer produces the PDF —
// no second layout engine, and the preview and the file show the same content.

import type { DocBlock } from "@/features/doc/model";
import { formatMoney } from "./format";
import { lineTotal, totalsFor, type LineItem } from "./billing";

const para = (text: string, bold = false): DocBlock => ({
  kind: "paragraph",
  text,
  runs: [{ text, bold }],
});

const heading = (text: string, level: 1 | 2 | 3 = 2): DocBlock => ({
  kind: "heading",
  level,
  text,
  runs: [{ text }],
});

function nonEmptyLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export type BillingParty = { name: string; details: string };

export type InvoiceData = {
  business: BillingParty;
  customer: BillingParty;
  number: string;
  date: string;
  dueDate: string;
  currency: string;
  items: LineItem[];
  discount: number;
  taxPercent: number;
  notes: string;
  payment: string;
  locale: string;
};

function itemRows(items: LineItem[], currency: string, locale: string): string[][] {
  return items.map((item) => [
    item.description || "—",
    String(item.quantity),
    formatMoney(item.unitPrice, currency, locale),
    formatMoney(lineTotal(item), currency, locale),
  ]);
}

type TotalsSource = {
  items: LineItem[];
  discount: number;
  taxPercent: number;
  currency: string;
  locale: string;
};

function totalsRows(source: TotalsSource): string[][] {
  const totals = totalsFor(source.items, source.discount, source.taxPercent);
  const money = (value: number) => formatMoney(value, source.currency, source.locale);
  const rows: string[][] = [["Subtotal", money(totals.subtotal)]];
  if (totals.discount > 0) rows.push(["Discount", `-${money(totals.discount)}`]);
  if (totals.tax > 0) rows.push([`Tax (${source.taxPercent}%)`, money(totals.tax)]);
  rows.push(["Total", money(totals.total)]);
  return rows;
}

export function invoiceBlocks(data: InvoiceData): DocBlock[] {
  const blocks: DocBlock[] = [heading("INVOICE", 1)];
  blocks.push(para(data.business.name || "Your business", true));
  for (const line of nonEmptyLines(data.business.details)) blocks.push(para(line));

  blocks.push({ kind: "paragraph", text: "", runs: [] });
  blocks.push(heading("Billed to", 3));
  blocks.push(para(data.customer.name || "Customer", true));
  for (const line of nonEmptyLines(data.customer.details)) blocks.push(para(line));

  blocks.push({ kind: "paragraph", text: "", runs: [] });
  const meta: string[] = [`Invoice no. ${data.number || "—"}`, `Date: ${data.date || "—"}`];
  if (data.dueDate) meta.push(`Due: ${data.dueDate}`);
  blocks.push(para(meta.join("   ·   ")));

  blocks.push({ kind: "table", rows: [["Description", "Qty", "Unit price", "Amount"], ...itemRows(data.items, data.currency, data.locale)], header: true });
  blocks.push({ kind: "paragraph", text: "", runs: [] });
  blocks.push({ kind: "table", rows: totalsRows(data), header: false });

  if (data.payment.trim()) {
    blocks.push(heading("Payment details", 3));
    for (const line of nonEmptyLines(data.payment)) blocks.push(para(line));
  }
  if (data.notes.trim()) {
    blocks.push(heading("Notes", 3));
    for (const line of nonEmptyLines(data.notes)) blocks.push(para(line));
  }
  return blocks;
}

export type ReceiptData = {
  business: BillingParty;
  customer: BillingParty;
  number: string;
  date: string;
  currency: string;
  items: LineItem[];
  discount: number;
  taxPercent: number;
  paymentMethod: string;
  notes: string;
  locale: string;
};

export function receiptBlocks(data: ReceiptData): DocBlock[] {
  const blocks: DocBlock[] = [heading("RECEIPT", 1)];
  blocks.push(para(data.business.name || "Your business", true));
  for (const line of nonEmptyLines(data.business.details)) blocks.push(para(line));

  blocks.push({ kind: "paragraph", text: "", runs: [] });
  blocks.push(para(`Receipt no. ${data.number || "—"}   ·   ${data.date || "—"}`));
  if (data.customer.name.trim() || data.customer.details.trim()) {
    blocks.push(heading("Customer", 3));
    blocks.push(para(data.customer.name || "Customer", true));
    for (const line of nonEmptyLines(data.customer.details)) blocks.push(para(line));
  }

  blocks.push({ kind: "table", rows: [["Item", "Qty", "Price", "Amount"], ...itemRows(data.items, data.currency, data.locale)], header: true });
  blocks.push({ kind: "paragraph", text: "", runs: [] });
  blocks.push({ kind: "table", rows: totalsRows(data), header: false });

  if (data.paymentMethod.trim()) blocks.push(para(`Paid by: ${data.paymentMethod}`));
  if (data.notes.trim()) {
    blocks.push(heading("Notes", 3));
    for (const line of nonEmptyLines(data.notes)) blocks.push(para(line));
  }
  blocks.push(para("Thank you for your business."));
  return blocks;
}

export type ResumeEntry = {
  id: string;
  title: string;
  subtitle: string;
  start: string;
  end: string;
  details: string;
};

export type ResumeData = {
  name: string;
  headline: string;
  contact: string;
  summary: string;
  experience: ResumeEntry[];
  education: ResumeEntry[];
  skills: string;
  projects: ResumeEntry[];
  certifications: ResumeEntry[];
  languages: string;
};

function dateRange(entry: ResumeEntry): string {
  const start = entry.start.trim();
  const end = entry.end.trim();
  if (start && end) return `${start} — ${end}`;
  return start || end;
}

function entryBlocks(entry: ResumeEntry): DocBlock[] {
  const blocks: DocBlock[] = [];
  const title = [entry.title, entry.subtitle].filter(Boolean).join(" — ");
  if (title) blocks.push(para(title, true));
  const range = dateRange(entry);
  if (range) blocks.push(para(range));
  for (const line of nonEmptyLines(entry.details)) blocks.push(para(line));
  return blocks;
}

export function resumeBlocks(data: ResumeData): DocBlock[] {
  const blocks: DocBlock[] = [heading(data.name || "Your name", 1)];
  if (data.headline.trim()) blocks.push(para(data.headline));
  if (data.contact.trim()) blocks.push(para(data.contact));

  const section = (title: string, body: DocBlock[]) => {
    if (body.length === 0) return;
    blocks.push(heading(title, 2));
    blocks.push(...body);
  };

  if (data.summary.trim()) section("Summary", nonEmptyLines(data.summary).map((line) => para(line)));
  section("Experience", data.experience.flatMap(entryBlocks));
  section("Education", data.education.flatMap(entryBlocks));
  section("Projects", data.projects.flatMap(entryBlocks));
  section("Certifications", data.certifications.flatMap(entryBlocks));
  if (data.skills.trim()) section("Skills", [para(data.skills.replace(/\n/g, ", "))]);
  if (data.languages.trim()) section("Languages", [para(data.languages.replace(/\n/g, ", "))]);
  return blocks;
}
