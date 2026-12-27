import Link from "next/link";
import { Empty, Section, Status, Table, type Tone } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireAdmin } from "@/lib/monitor/auth";
import { invoiceDate, invoiceMoney, type InvoiceStatus } from "@/lib/monitor/invoice";
import { invoiceSettings, listInvoices, missingDetails } from "@/lib/monitor/invoice-data";

const STATUS: Record<InvoiceStatus, [Tone, string]> = { draft: ["quiet", "Draft"], issued: ["warn", "Unpaid"], paid: ["good", "Paid"], void: ["quiet", "Void"] };

export default async function InvoicesPage() {
  await requireAdmin();
  const [invoices, settings] = await Promise.all([listInvoices(), invoiceSettings()]);
  const missing = missingDetails(settings.issuer);
  const owed = new Map<string, number>();
  for (const i of invoices) if (i.status === "issued") owed.set(i.currency, (owed.get(i.currency) ?? 0) + i.totalMinor);
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-heading-lg">Invoices</h1>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/admin/invoices/settings" className="py-3 type-body-sm link">Invoice settings</Link>
          <ButtonLink href="/admin/invoices/new" className="px-4 py-2 type-body-sm">New invoice</ButtonLink>
        </div>
      </div>
      {missing.length ? <div className="mb-8"><Empty>Before you issue an invoice, add your {missing.join(", ")} in <Link href="/admin/invoices/settings" className="link">invoice settings</Link>.</Empty></div> : null}
      <Section title="Awaiting payment">
        {owed.size ? <ul className="flex flex-wrap gap-x-12 gap-y-4">{[...owed].map(([currency, minor]) => <li key={currency} className="type-heading-md tabular-nums">{invoiceMoney(minor, currency)}</li>)}</ul> : <Empty>No issued invoice is waiting for payment.</Empty>}
      </Section>
      <Section title="All invoices" aside={`${invoices.length} ${invoices.length === 1 ? "invoice" : "invoices"}`}>
        {invoices.length ? (
          <Table caption="All invoices" head={["Invoice", "Status", ["Total", "right"]]}>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="min-w-32"><Link href={`/admin/invoices/${i.id}`} className="link">{i.number ?? "Draft"}</Link><span className="mt-1 block">{i.client}</span></td>
                <td>{i.overdue ? <Status tone="bad">Overdue</Status> : <Status tone={STATUS[i.status][0]}>{STATUS[i.status][1]}</Status>}{i.status === "issued" ? <span className="mt-1 block whitespace-nowrap type-caption text-ink-muted">Due {invoiceDate(i.dueOn)}</span> : null}</td>
                <td className="whitespace-nowrap text-right type-mono">{invoiceMoney(i.totalMinor, i.currency)}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty>No invoice yet. Choose New invoice to make the first one.</Empty>}
      </Section>
    </>
  );
}
