// Invoice and receipt line-item maths, shared by both builders and their PDF
// export. Money is rounded at every published step so the printed subtotal,
// tax and total always add up.

import { round2 } from "./format";

export type LineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type Totals = {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
};

export function lineTotal(item: LineItem): number {
  if (!Number.isFinite(item.quantity) || !Number.isFinite(item.unitPrice)) return 0;
  return round2(item.quantity * item.unitPrice);
}

export function totalsFor(items: LineItem[], discountValue: number, taxPercent: number): Totals {
  const subtotal = round2(items.reduce((sum, item) => sum + lineTotal(item), 0));
  const discount = round2(Math.min(Math.max(0, discountValue || 0), subtotal));
  const taxable = round2(subtotal - discount);
  const tax = Number.isFinite(taxPercent) && taxPercent > 0 ? round2((taxable * taxPercent) / 100) : 0;
  return { subtotal, discount, tax, total: round2(taxable + tax) };
}

let seq = 0;

/** New blank line item. Ids only need to be unique within one document. */
export function newItem(): LineItem {
  seq += 1;
  return { id: `item-${seq}`, description: "", quantity: 1, unitPrice: 0 };
}
