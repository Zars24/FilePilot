"use client";

import { useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict, usePreferences } from "@/components/providers/preferences";
import { NumberInput, Select, Setting } from "@/components/tools/controls";
import { TextWorkbench } from "@/components/tools/text-workbench";
import { DocumentActions, DocumentPreview, TextField, useTodayDate } from "@/components/tools/everyday-shared";
import { CURRENCIES, formatMoney, safeFileStem } from "@/features/everyday/format";
import { lineTotal, newItem, totalsFor, type LineItem } from "@/features/everyday/billing";
import { invoiceBlocks, type InvoiceData } from "@/features/everyday/documents";
import type { ToolMeta } from "@/features/registry";

export function InvoiceGeneratorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const { locale } = usePreferences();
  const copy = dict.everyday.invoice;
  const label = dict.tools[tool.slug];

  const [businessName, setBusinessName] = useState("");
  const [businessDetails, setBusinessDetails] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerDetails, setCustomerDetails] = useState("");
  const [number, setNumber] = useState("INV-0001");
  const [date, setDate] = useTodayDate();
  const [dueDate, setDueDate] = useState("");
  const [currency, setCurrency] = useState("IDR");
  const [discount, setDiscount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(11);
  const [notes, setNotes] = useState("");
  const [payment, setPayment] = useState("");
  const [items, setItems] = useState<LineItem[]>(() => [newItem()]);

  const data: InvoiceData = useMemo(
    () => ({
      business: { name: businessName, details: businessDetails },
      customer: { name: customerName, details: customerDetails },
      number,
      date,
      dueDate,
      currency,
      items,
      discount,
      taxPercent,
      notes,
      payment,
      locale,
    }),
    [businessName, businessDetails, customerName, customerDetails, number, date, dueDate, currency, items, discount, taxPercent, notes, payment, locale],
  );

  const blocks = useMemo(() => invoiceBlocks(data), [data]);
  const totals = totalsFor(items, discount, taxPercent);
  const currencyOptions = CURRENCIES.map((code) => ({ value: code, label: code }));

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const addItem = () => setItems((current) => [...current, newItem()]);

  const removeItem = (id: string) => {
    setItems((current) => (current.length > 1 ? current.filter((item) => item.id !== id) : current));
  };

  return (
    <TextWorkbench label={label.title}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={copy.businessName} value={businessName} onChange={setBusinessName} />
        <TextField label={copy.customerName} value={customerName} onChange={setCustomerName} />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{copy.businessDetails}</span>
          <textarea
            value={businessDetails}
            rows={3}
            onChange={(e) => setBusinessDetails(e.target.value)}
            placeholder={copy.addressHint}
            className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{copy.customerDetails}</span>
          <textarea
            value={customerDetails}
            rows={3}
            onChange={(e) => setCustomerDetails(e.target.value)}
            placeholder={copy.addressHint}
            className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <TextField label={copy.number} value={number} onChange={setNumber} className="w-40 font-mono" />
        <TextField label={copy.date} type="date" value={date} onChange={setDate} className="w-44" />
        <TextField label={copy.dueDate} type="date" value={dueDate} onChange={setDueDate} className="w-44" />
        <Setting label={copy.currency}>
          <Select value={currency} onChange={setCurrency} options={currencyOptions} ariaLabel={copy.currency} />
        </Setting>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-ink">{copy.items}</span>
          <Button tone="secondary" onClick={addItem}>
            + {copy.addItem}
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          {items.map((item, index) => (
            <Panel key={item.id} className="grid gap-3 p-3 sm:grid-cols-[1fr_6rem_9rem_auto] sm:items-end">
              <TextField
                label={`${copy.description} ${index + 1}`}
                value={item.description}
                onChange={(value) => updateItem(item.id, { description: value })}
              />
              <NumberInput
                label={copy.quantity}
                value={item.quantity}
                min={0}
                onChange={(value) => updateItem(item.id, { quantity: value })}
              />
              <NumberInput
                label={copy.unitPrice}
                value={item.unitPrice}
                min={0}
                onChange={(value) => updateItem(item.id, { unitPrice: value })}
                className="w-full"
              />
              <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                <span className="font-mono text-xs text-muted tabular-nums">
                  {formatMoney(lineTotal(item), currency, locale)}
                </span>
                <Button tone="quiet" onClick={() => removeItem(item.id)} disabled={items.length === 1}>
                  {copy.removeItem}
                </Button>
              </div>
            </Panel>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <NumberInput label={`${copy.discount} (${currency})`} value={discount} min={0} onChange={setDiscount} className="w-32" />
        <NumberInput label={`${copy.tax} (%)`} value={taxPercent} min={0} max={100} onChange={setTaxPercent} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{copy.payment}</span>
          <textarea
            value={payment}
            rows={3}
            onChange={(e) => setPayment(e.target.value)}
            placeholder={copy.paymentHint}
            className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{copy.notes}</span>
          <textarea
            value={notes}
            rows={3}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
      </div>

      <p className="font-mono text-xs text-muted">
        {copy.subtotal}: {formatMoney(totals.subtotal, currency, locale)} · {copy.discount}:{" "}
        {formatMoney(totals.discount, currency, locale)} · {copy.tax}:{" "}
        {formatMoney(totals.tax, currency, locale)} · {copy.total}:{" "}
        <span className="text-ink">{formatMoney(totals.total, currency, locale)}</span>
      </p>

      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium text-ink">{copy.preview}</span>
        <DocumentPreview blocks={blocks} />
      </div>

      <DocumentActions blocks={blocks} filename={`${safeFileStem(number, "invoice")}.pdf`} title={number || "Invoice"} />
    </TextWorkbench>
  );
}
