"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Result } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/monitor/auth";
import { db } from "@/lib/monitor/db";
import { fail, oneOf, recordId, text } from "@/lib/monitor/forms";
import { parseHundredths, printable, todayInLagos, totals, type BillTo, type InvoiceLine, type Issuer } from "@/lib/monitor/invoice";
import { invoiceSettings, missingDetails } from "@/lib/monitor/invoice-data";
import { CURRENCIES, isDay, parseAmount } from "@/lib/monitor/metrics";

const MAX_LINES = 50;
const MAX_TOTAL = 1e15; // Ten trillion naira. Keeps every figure exact.
const NOT_PRINTABLE = "The invoice font has no Arabic letters or emoji. Write the client, items and notes in Latin letters.";
const RELOAD = "Reload the page and try again.";

const all = (form: FormData, name: string, max: number) => form.getAll(name).map((v) => (typeof v === "string" ? v.trim().slice(0, max) : ""));

function readInvoice(form: FormData) {
  const billTo: BillTo = { name: text(form, "client", 120), address: text(form, "address"), city: text(form, "city", 120), contact: text(form, "contact", 120), tin: text(form, "tin", 40) };
  if (!billTo.name) return "Enter the client's name.";
  const currency = oneOf(text(form, "currency"), CURRENCIES);
  if (!currency) return "Choose a currency.";
  const issuedOn = text(form, "issued");
  const dueOn = text(form, "due");
  if (!isDay(issuedOn) || !isDay(dueOn)) return "Enter the issue date and the due date.";
  if (dueOn < issuedOn) return "The due date is before the issue date.";
  const vat = text(form, "vat") === "0" ? 0 : parseHundredths(text(form, "vat"));
  if (vat === null || vat > 10_000) return "Enter the VAT rate as a number, for example 7.5. Enter 0 for no VAT.";
  const discount = parseAmount(text(form, "discount") || "0", currency);
  if (discount === null) return "Enter the discount as a number, or leave it empty.";

  const [names, details, quantities, prices] = [all(form, "item", 120), all(form, "detail", 200), all(form, "quantity", 20), all(form, "price", 20)];
  const lines: InvoiceLine[] = [];
  for (const [i, name] of names.entries()) {
    const [detail, quantity, price] = [details[i] ?? "", parseHundredths(quantities[i] ?? ""), parseAmount(prices[i] ?? "", currency)];
    if (!name && !detail && !prices[i]) continue;
    if (!name) return `Item ${i + 1} needs a name.`;
    if (!quantity) return `Item ${i + 1} needs a quantity above zero, for example 1 or 1.5.`;
    if (price === null) return `Item ${i + 1} needs a unit price, for example 24,000.`;
    lines.push({ name, detail, quantity, unitMinor: price });
  }
  if (lines.length === 0) return "Add at least one item.";
  if (lines.length > MAX_LINES) return `An invoice holds up to ${MAX_LINES} items.`;
  const sum = totals(lines, discount, vat);
  if (sum.total > MAX_TOTAL || sum.subtotal > MAX_TOTAL) return "The total is too large. Check the quantities and prices.";
  if (discount > sum.subtotal) return "The discount is more than the subtotal.";
  const notes = text(form, "notes", 500).replace(/\s+/g, " ");
  if (![...Object.values(billTo), notes, ...lines.flatMap((l) => [l.name, l.detail])].every(printable)) return NOT_PRINTABLE;
  return { billTo, currency, issuedOn, dueOn, vat, discount, notes, lines };
}

/** Saves a draft, or saves and issues in one step. Issuing takes the next number and freezes the invoice. */
export async function saveInvoice(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const v = readInvoice(form);
  if (typeof v === "string") return fail(v);
  const issue = form.get("intent") === "issue";
  const existing = text(form, "id") ? recordId(form) : null;
  if (text(form, "id") && !existing) return fail(RELOAD);
  const settings = await invoiceSettings();
  if (issue) {
    const missing = missingDetails(settings.issuer);
    if (missing.length) return fail(`Save it as a draft for now. Invoice settings still need the ${missing.join(", ")}.`);
  }
  let id: string | null;
  try {
    id = await db().begin(async (sql) => {
      const [found] = await sql`select id from customers where lower(name) = ${v.billTo.name.toLowerCase()} order by id limit 1`;
      const [client] = found
        ? await sql`update customers set address = coalesce(${v.billTo.address || null}, address), city = coalesce(${v.billTo.city || null}, city),
            contact = coalesce(${v.billTo.contact || null}, contact), tin = coalesce(${v.billTo.tin || null}, tin) where id = ${found.id} returning id`
        : await sql`insert into customers (name, address, city, contact, tin) values (${v.billTo.name}, ${v.billTo.address || null}, ${v.billTo.city || null}, ${v.billTo.contact || null}, ${v.billTo.tin || null}) returning id`;
      const [row] = existing
        ? await sql`update invoices set customer_id = ${client.id}, issued_on = ${v.issuedOn}, due_on = ${v.dueOn}, currency = ${v.currency}, vat_basis_points = ${v.vat},
            discount_minor = ${v.discount}, notes = ${v.notes}, bill_to = ${sql.json(v.billTo)} where id = ${existing} and status = 'draft' returning id`
        : await sql`insert into invoices (customer_id, issued_on, due_on, currency, vat_basis_points, discount_minor, notes, bill_to)
            values (${client.id}, ${v.issuedOn}, ${v.dueOn}, ${v.currency}, ${v.vat}, ${v.discount}, ${v.notes}, ${sql.json(v.billTo)}) returning id`;
      if (!row) return null;
      if (existing) await sql`delete from invoice_lines where invoice_id = ${row.id}`;
      await sql`insert into invoice_lines ${sql(v.lines.map((l, position) => ({ invoice_id: row.id, position, name: l.name, detail: l.detail, quantity: l.quantity, unit_minor: l.unitMinor })))}`;
      if (issue) {
        // The row lock makes numbers run in order without gaps, even if two invoices are issued at once.
        const [n] = await sql`update invoice_settings set next_number = next_number + 1 where id = 1 returning prefix, next_number - 1 as number`;
        await sql`update invoices set status = 'issued', number = ${n.prefix + String(n.number).padStart(4, "0")}, issuer = ${sql.json(settings.issuer)} where id = ${row.id}`;
      }
      return row.id as string;
    });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return fail("That invoice number is already used. Raise the next number in Invoice settings.");
    throw error;
  }
  if (!id) return fail("This invoice has already been issued, so it cannot be changed.");
  revalidatePath("/admin", "layout");
  redirect(`/admin/invoices/${id}`);
}

export async function deleteDraft(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  if (!id) return fail(RELOAD);
  if (form.get("sure") !== "on") return fail("Tick the box to confirm.");
  const rows = await db()`delete from invoices where id = ${id} and status = 'draft' returning id`;
  if (!rows.length) return fail("Only a draft can be deleted.");
  revalidatePath("/admin", "layout");
  redirect("/admin/invoices");
}

export async function markPaid(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  const paidOn = text(form, "paid");
  if (!id) return fail(RELOAD);
  if (!isDay(paidOn) || paidOn > todayInLagos()) return fail("Enter the day the money arrived. It cannot be in the future.");
  const rows = await db()`update invoices set status = 'paid', paid_on = ${paidOn} where id = ${id} and status = 'issued' returning id`;
  if (!rows.length) return fail(RELOAD);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Marked as paid." };
}

/** For a payment recorded by mistake. */
export async function markUnpaid(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  const rows = id ? await db()`update invoices set status = 'issued', paid_on = null where id = ${id} and status = 'paid' returning id` : [];
  if (!rows.length) return fail(RELOAD);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Marked as not paid." };
}

/** An issued invoice is never deleted: it stays on record with its number, marked void. */
export async function voidInvoice(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  if (!id) return fail(RELOAD);
  if (form.get("sure") !== "on") return fail("Tick the box to confirm.");
  const rows = await db()`update invoices set status = 'void' where id = ${id} and status = 'issued' returning id`;
  if (!rows.length) return fail("Only an unpaid, issued invoice can be voided.");
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Invoice voided." };
}

export async function saveInvoiceSettings(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const issuer: Issuer = {
    headerLine: text(form, "headerLine", 60), address: text(form, "address"), city: text(form, "city", 120), rcNumber: text(form, "rcNumber", 40), tin: text(form, "tin", 40),
    email: text(form, "email", 120), website: text(form, "website", 120), phone: text(form, "phone", 60),
    bankName: text(form, "bankName", 80), accountName: text(form, "accountName", 80), accountNumber: text(form, "accountNumber", 40),
  };
  if (!Object.values(issuer).every(printable)) return fail(NOT_PRINTABLE);
  const vat = text(form, "vat") === "0" ? 0 : parseHundredths(text(form, "vat"));
  const dueDays = Number(text(form, "dueDays"));
  const prefix = text(form, "prefix", 12);
  const next = Number(text(form, "nextNumber"));
  if (vat === null || vat > 10_000) return fail("Enter the VAT rate as a number, for example 7.5.");
  if (!Number.isInteger(dueDays) || dueDays < 0 || dueDays > 365) return fail("Enter the days to pay as a whole number up to 365.");
  if (!/^[A-Za-z0-9/-]*$/.test(prefix)) return fail("Use letters, numbers, hyphens and slashes in the number prefix.");
  if (!Number.isInteger(next) || next < 1 || next > 9_999_999) return fail("Enter the next number as a whole number above zero.");
  const [taken] = await db()`select 1 from invoices where number = ${prefix + String(next).padStart(4, "0")}`;
  if (taken) return fail("That next number is already on an invoice. Choose a higher one.");
  await db()`insert into invoice_settings (id, issuer, vat_basis_points, due_days, prefix, next_number) values (1, ${db().json(issuer)}, ${vat}, ${dueDays}, ${prefix}, ${next})
    on conflict (id) do update set issuer = excluded.issuer, vat_basis_points = excluded.vat_basis_points, due_days = excluded.due_days, prefix = excluded.prefix, next_number = excluded.next_number`;
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Saved. New invoices use these details." };
}
