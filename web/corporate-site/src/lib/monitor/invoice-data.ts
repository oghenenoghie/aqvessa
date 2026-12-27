import { db } from "@/lib/monitor/db";
import { totals, type BillTo, type InvoiceDocument, type InvoiceLine, type InvoiceStatus, type Issuer } from "@/lib/monitor/invoice";

export type InvoiceSettings = { issuer: Issuer; vatBasisPoints: number; dueDays: number; prefix: string; nextNumber: number };

const BLANK: Issuer = {
  headerLine: "AQVESSA LIMITED", address: "", city: "", rcNumber: "", tin: "", email: "", website: "", phone: "",
  bankName: "", accountName: "AQVESSA LIMITED", accountNumber: "",
};

export async function invoiceSettings(): Promise<InvoiceSettings> {
  const [r] = await db()`select issuer, vat_basis_points, due_days, prefix, next_number from invoice_settings where id = 1`;
  return { issuer: { ...BLANK, ...r?.issuer }, vatBasisPoints: r?.vat_basis_points ?? 750, dueDays: r?.due_days ?? 10, prefix: r?.prefix ?? "INV-", nextNumber: r?.next_number ?? 1 };
}

/** What an invoice cannot go out without. */
export const missingDetails = (i: Issuer): string[] =>
  ([["address", "registered address"], ["bankName", "bank"], ["accountName", "account name"], ["accountNumber", "account number"]] as const).filter(([key]) => !i[key]).map(([, label]) => label);

export type InvoiceRow = {
  id: string; number: string | null; client: string; status: InvoiceStatus; issuedOn: string; dueOn: string; currency: string; totalMinor: number; overdue: boolean;
};

export async function listInvoices(): Promise<InvoiceRow[]> {
  const rows = await db()`
    select i.id, i.number, i.bill_to->>'name' as client, i.status, i.issued_on::text, i.due_on::text, i.currency, i.vat_basis_points, i.discount_minor,
      i.status = 'issued' and i.due_on < (now() at time zone 'Africa/Lagos')::date as overdue,
      json_agg(json_build_object('quantity', l.quantity, 'unitMinor', l.unit_minor) order by l.position) as lines
    from invoices i join invoice_lines l on l.invoice_id = i.id group by i.id order by i.id desc`;
  return rows.map((r) => ({
    id: r.id, number: r.number, client: r.client, status: r.status, issuedOn: r.issued_on, dueOn: r.due_on, currency: r.currency, overdue: r.overdue,
    totalMinor: totals(r.lines, Number(r.discount_minor), r.vat_basis_points).total,
  }));
}

/** An issued invoice keeps the company details it was issued with. A draft shows the current ones. */
export async function getInvoice(id: string): Promise<(InvoiceDocument & { id: string; paidOn: string | null }) | null> {
  if (!/^\d{1,18}$/.test(id)) return null;
  const [[r], lines] = await Promise.all([
    db()`select id, number, status, issued_on::text, due_on::text, currency, vat_basis_points, discount_minor, notes, bill_to, issuer, paid_on::text from invoices where id = ${id}`,
    db()`select name, detail, quantity, unit_minor from invoice_lines where invoice_id = ${id} order by position`,
  ]);
  if (!r) return null;
  return {
    id: r.id, number: r.number, status: r.status, issuedOn: r.issued_on, dueOn: r.due_on, currency: r.currency, vatBasisPoints: r.vat_basis_points,
    discountMinor: Number(r.discount_minor), notes: r.notes, billTo: r.bill_to, issuer: r.issuer ?? (await invoiceSettings()).issuer, paidOn: r.paid_on,
    lines: lines.map((l): InvoiceLine => ({ name: l.name, detail: l.detail, quantity: l.quantity, unitMinor: Number(l.unit_minor) })),
  };
}

export const listClients = async (): Promise<BillTo[]> =>
  (await db()`select name, coalesce(address, '') as address, coalesce(city, '') as city, coalesce(contact, '') as contact, coalesce(tin, '') as tin
    from customers order by lower(name)`).map((r) => ({ name: r.name, address: r.address, city: r.city, contact: r.contact, tin: r.tin }));
