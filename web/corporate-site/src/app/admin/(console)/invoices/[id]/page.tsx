import { notFound } from "next/navigation";
import { deleteDraft, markPaid, markUnpaid, voidInvoice } from "@/app/admin/invoice-actions";
import { ActionForm } from "@/components/admin/action-form";
import { InvoiceForm } from "@/components/admin/invoice-form";
import { control, FieldRow, Section, Table } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { requireAdmin } from "@/lib/monitor/auth";
import { invoiceMoney, plainAmount, showHundredths, showRate, todayInLagos, totals } from "@/lib/monitor/invoice";
import { getInvoice, invoiceSettings, listClients, missingDetails } from "@/lib/monitor/invoice-data";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const invoice = await getInvoice((await params).id);
  if (!invoice) notFound();
  const { id, currency, lines } = invoice;
  const pdf = `/admin/invoices/${id}/pdf`;

  if (invoice.status === "draft") {
    const [settings, clients] = await Promise.all([invoiceSettings(), listClients()]);
    return (
      <>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="type-heading-lg">Draft invoice</h1>
          <a href={pdf} download className="py-3 type-body-sm link">Download the saved draft as PDF</a>
        </div>
        <InvoiceForm
          missing={missingDetails(settings.issuer)} clients={clients} dueDays={settings.dueDays} nextNumber={settings.prefix + String(settings.nextNumber).padStart(4, "0")}
          draft={{
            id, billTo: invoice.billTo, issued: invoice.issuedOn, due: invoice.dueOn, currency, vat: showRate(invoice.vatBasisPoints), notes: invoice.notes,
            discount: invoice.discountMinor ? plainAmount(invoice.discountMinor, currency) : "",
            lines: lines.map((l) => ({ item: l.name, detail: l.detail, quantity: String(l.quantity / 100), price: plainAmount(l.unitMinor, currency) })),
          }}
        />
        <Section title="Delete this draft">
          <ActionForm action={deleteDraft} submit="Delete draft" pending="Deleting">
            <input type="hidden" name="id" value={id} />
            <Sure>Delete it for good.</Sure>
          </ActionForm>
        </Section>
      </>
    );
  }

  const sum = totals(lines, invoice.discountMinor, invoice.vatBasisPoints);
  const state = invoice.status === "paid" ? `Paid on ${formatDate(invoice.paidOn!)}` : invoice.status === "void" ? "Void" : `Due on ${formatDate(invoice.dueOn)}`;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="type-heading-lg">{invoice.number}</h1>
          <p className="mt-3 type-body-sm text-ink-muted">{invoice.billTo.name}. Issued on {formatDate(invoice.issuedOn)}. {state}.</p>
        </div>
        <ButtonLink href={pdf} download>Download PDF</ButtonLink>
      </div>
      <div className="mt-12">
        <Section title={invoiceMoney(sum.total, currency)} aside="Total due">
          <Table caption="Items" head={["Item", ["Quantity", "right"], ["Unit price", "right"], ["Amount", "right"]]}>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="min-w-48">{l.name}{l.detail ? <span className="block type-caption text-ink-muted">{l.detail}</span> : null}</td>
                <td className="text-right type-mono">{showHundredths(l.quantity)}</td>
                <td className="whitespace-nowrap text-right type-mono">{invoiceMoney(l.unitMinor, currency)}</td>
                <td className="whitespace-nowrap text-right type-mono">{invoiceMoney(sum.lines[i].amount, currency)}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 type-body-sm text-ink-muted">Subtotal {invoiceMoney(sum.subtotal, currency)}, discount {invoiceMoney(sum.discount, currency)}, VAT at {showRate(invoice.vatBasisPoints)}% {invoiceMoney(sum.vat, currency)}.</p>
        </Section>
        {invoice.status === "issued" ? (
          <>
            <Section title="Record the payment">
              <ActionForm action={markPaid} submit="Mark as paid" pending="Saving" className="max-w-xs">
                <input type="hidden" name="id" value={id} />
                <FieldRow label="Paid on" name="paid"><input id="paid" name="paid" type="date" required defaultValue={todayInLagos()} className={control} /></FieldRow>
              </ActionForm>
            </Section>
            <Section title="Void this invoice">
              <p className="mb-4 max-w-prose type-body-sm text-ink-muted">Use this for a mistake, then issue a new invoice. The number stays on record and is not used again.</p>
              <ActionForm action={voidInvoice} submit="Void invoice" pending="Saving">
                <input type="hidden" name="id" value={id} />
                <Sure>Void it. This cannot be undone.</Sure>
              </ActionForm>
            </Section>
          </>
        ) : invoice.status === "paid" ? (
          <Section title="Payment recorded by mistake">
            <ActionForm action={markUnpaid} submit="Mark as not paid" pending="Saving"><input type="hidden" name="id" value={id} /></ActionForm>
          </Section>
        ) : null}
      </div>
    </>
  );
}

const Sure = ({ children }: { children: string }) => (
  <label className="flex min-h-11 items-center gap-3 type-body-sm"><input type="checkbox" name="sure" className="size-5 flex-none accent-brand" />{children}</label>
);
