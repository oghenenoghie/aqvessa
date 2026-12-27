"use client";

import Link from "next/link";
import { startTransition, useActionState, useId, useState, type FormEvent } from "react";
import { saveInvoice } from "@/app/admin/invoice-actions";
import { control, FieldRow } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { addDays, invoiceMoney, parseHundredths, showRate, totals, type BillTo } from "@/lib/monitor/invoice";
import { CURRENCIES, isDay, parseAmount } from "@/lib/monitor/metrics";
import { cn } from "@/lib/utils";

export type FormLine = { item: string; detail: string; quantity: string; price: string };
export type InvoiceDraft = {
  id?: string; billTo: BillTo; issued: string; due: string; currency: string; vat: string; discount: string; notes: string; lines: FormLine[];
};
type Keyed = FormLine & { key: number };

const BLANK: FormLine = { item: "", detail: "", quantity: "1", price: "" };

export function InvoiceForm({ draft, clients, dueDays, nextNumber, missing }: {
  draft: InvoiceDraft; clients: BillTo[]; dueDays: number; nextNumber: string; /** Company details that must be saved before anything can be issued. */ missing: string[];
}) {
  const uid = useId();
  const [result, run, pending] = useActionState(saveInvoice, null);
  const [v, setV] = useState(draft);
  const [lines, setLines] = useState<Keyed[]>(() => (draft.lines.length ? draft.lines : [BLANK]).map((l, key) => ({ ...l, key })));
  const [nextKey, setNextKey] = useState(lines.length);

  const set = (patch: Partial<InvoiceDraft>) => setV((old) => ({ ...old, ...patch }));
  const setClient = (patch: Partial<BillTo>) => setV((old) => ({ ...old, billTo: { ...old.billTo, ...patch } }));
  const setLine = (key: number, patch: Partial<FormLine>) => setLines((old) => old.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const read = lines.map((l) => ({ quantity: parseHundredths(l.quantity) ?? 0, unitMinor: parseAmount(l.price, v.currency) ?? 0 }));
  const sum = totals(read, parseAmount(v.discount || "0", v.currency) ?? 0, Math.min(parseHundredths(v.vat) ?? 0, 10_000));
  const money = (minor: number) => invoiceMoney(minor, v.currency);

  // Sent by hand, not as a form action: React empties a form after an action, and an error must not lose the work.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => run(data));
  }

  return (
    <form onSubmit={submit} className="grid gap-10">
      {missing.length ? (
        <div className="rounded-md border border-signal-warning bg-surface p-4 type-body-sm">
          <p className="font-medium text-signal-warning">Set up your invoice details first</p>
          <p className="mt-2 max-w-prose">Your {missing.join(", ")} must be saved before you can issue an invoice. Until then you can only save drafts.</p>
          <Link href="/admin/invoices/settings" className="mt-2 inline-flex min-h-11 items-center link">Open invoice settings</Link>
        </div>
      ) : null}
      {v.id ? <input type="hidden" name="id" value={v.id} /> : null}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 type-heading-md">Bill to</legend>
        <FieldRow label="Client or company" name="client">
          <input
            id="client" name="client" list="known-clients" required maxLength={120} autoComplete="off" className={control} value={v.billTo.name}
            onChange={(e) => {
              const match = (name: string) => clients.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
              const name = e.target.value;
              const known = match(name);
              // Moving off a saved client clears its address, so it cannot end up on another client's invoice.
              if (known) setClient({ ...known, name });
              else setClient(match(v.billTo.name) ? { name, address: "", city: "", contact: "", tin: "" } : { name });
            }}
          />
          <datalist id="known-clients">{clients.map((c, i) => <option key={i} value={c.name} />)}</datalist>
        </FieldRow>
        <FieldRow label="Contact person (optional)" name="contact"><input id="contact" name="contact" maxLength={120} autoComplete="off" value={v.billTo.contact} onChange={(e) => setClient({ contact: e.target.value })} className={control} /></FieldRow>
        <FieldRow label="Billing address (optional)" name="address"><input id="address" name="address" maxLength={200} autoComplete="off" value={v.billTo.address} onChange={(e) => setClient({ address: e.target.value })} className={control} /></FieldRow>
        <FieldRow label="City, state and country (optional)" name="city"><input id="city" name="city" maxLength={120} autoComplete="off" value={v.billTo.city} onChange={(e) => setClient({ city: e.target.value })} className={control} /></FieldRow>
        <FieldRow label="Client TIN (optional)" name="tin"><input id="tin" name="tin" maxLength={40} autoComplete="off" value={v.billTo.tin} onChange={(e) => setClient({ tin: e.target.value })} className={control} /></FieldRow>
      </fieldset>

      <fieldset className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <legend className="mb-4 type-heading-md">Dates and currency</legend>
        <FieldRow label="Issue date" name="issued"><input id="issued" name="issued" type="date" required value={v.issued} onChange={(e) => set({ issued: e.target.value, ...(isDay(e.target.value) ? { due: addDays(e.target.value, dueDays) } : {}) })} className={control} /></FieldRow>
        <FieldRow label="Due date" name="due"><input id="due" name="due" type="date" required min={v.issued} value={v.due} onChange={(e) => set({ due: e.target.value })} className={control} /></FieldRow>
        <FieldRow label="Currency" name="currency"><select id="currency" name="currency" value={v.currency} onChange={(e) => set({ currency: e.target.value })} className={control}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></FieldRow>
        <FieldRow label="VAT rate, %" name="vat"><input id="vat" name="vat" required inputMode="decimal" value={v.vat} onChange={(e) => set({ vat: e.target.value })} className={control} /></FieldRow>
      </fieldset>

      <fieldset>
        <legend className="mb-4 type-heading-md">Items</legend>
        <ol className="grid gap-4">
          {lines.map((l, i) => {
            const id = (name: string) => `${uid}-${name}-${l.key}`;
            return (
              <li key={l.key} className="grid grid-cols-2 gap-4 rounded-md border border-hairline bg-surface-sunk p-4 lg:grid-cols-[2fr_2fr_5rem_9rem]">
                <div className="col-span-2 lg:col-span-1"><FieldRow label={`Item ${i + 1}`} name={id("item")}><input id={id("item")} name="item" maxLength={120} placeholder="Service or product" value={l.item} onChange={(e) => setLine(l.key, { item: e.target.value })} className={control} /></FieldRow></div>
                <div className="col-span-2 lg:col-span-1"><FieldRow label="Details (optional)" name={id("detail")}><input id={id("detail")} name="detail" maxLength={200} placeholder="Scope or billing period" value={l.detail} onChange={(e) => setLine(l.key, { detail: e.target.value })} className={control} /></FieldRow></div>
                <FieldRow label="Quantity" name={id("quantity")}><input id={id("quantity")} name="quantity" inputMode="decimal" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} className={cn(control, "tabular-nums")} /></FieldRow>
                <FieldRow label="Unit price" name={id("price")}><input id={id("price")} name="price" inputMode="decimal" value={l.price} onChange={(e) => setLine(l.key, { price: e.target.value })} className={cn(control, "tabular-nums")} /></FieldRow>
                <div className="col-span-2 flex min-h-11 items-center justify-between gap-4 lg:col-span-4">
                  <span className="type-mono text-ink-muted">{money(sum.lines[i].amount)}</span>
                  {lines.length > 1 ? <button type="button" onClick={() => setLines((old) => old.filter((o) => o.key !== l.key))} aria-label={`Remove item ${i + 1}`} className="min-h-11 cursor-pointer px-2 type-body-sm link">Remove</button> : null}
                </div>
              </li>
            );
          })}
        </ol>
        {lines.length < 50 ? <Button variant="line" className="mt-4 px-4 py-2 type-body-sm" onClick={() => { setLines((old) => [...old, { ...BLANK, key: nextKey }]); setNextKey(nextKey + 1); }}>Add an item</Button> : null}
      </fieldset>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <FieldRow label="Discount (optional)" name="discount"><input id="discount" name="discount" inputMode="decimal" value={v.discount} onChange={(e) => set({ discount: e.target.value })} className={control} /></FieldRow>
          <FieldRow label="Extra note on the invoice (optional)" name="notes"><textarea id="notes" name="notes" rows={3} maxLength={500} value={v.notes} onChange={(e) => set({ notes: e.target.value })} className={control} /></FieldRow>
        </div>
        <dl className="content-start self-start rounded-md border border-hairline bg-surface p-4 type-body-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:py-2">
          <div><dt className="text-ink-muted">Subtotal</dt><dd className="type-mono">{money(sum.subtotal)}</dd></div>
          <div><dt className="text-ink-muted">Discount</dt><dd className="type-mono">{money(sum.discount)}</dd></div>
          <div><dt className="text-ink-muted">VAT ({showRate(parseHundredths(v.vat) ?? 0)}%)</dt><dd className="type-mono">{money(sum.vat)}</dd></div>
          <div className="mt-2 items-baseline border-t border-hairline"><dt className="font-medium">Total due</dt><dd className="type-heading-md tabular-nums">{money(sum.total)}</dd></div>
        </dl>
      </div>

      <div className="grid gap-3">
        <div className="flex flex-wrap gap-3">
          {missing.length ? null : <Button type="submit" name="intent" value="issue" disabled={pending}>{pending ? "Saving" : `Issue as ${nextNumber}`}</Button>}
          <Button type="submit" name="intent" value="draft" variant={missing.length ? "primary" : "line"} disabled={pending}>Save as draft</Button>
        </div>
        <p role="status" className={cn("type-body-sm", result && !result.ok ? "text-signal-danger" : "text-ink-muted")}>
          {result ? `Error: ${result.message}` : missing.length ? "You can issue this draft after you save your invoice details." : "Issuing gives the invoice its number and locks it. A draft can still be changed."}
        </p>
      </div>
    </form>
  );
}
