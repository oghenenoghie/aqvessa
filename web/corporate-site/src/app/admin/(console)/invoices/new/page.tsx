import { InvoiceForm } from "@/components/admin/invoice-form";
import { requireAdmin } from "@/lib/monitor/auth";
import { addDays, showRate, todayInLagos } from "@/lib/monitor/invoice";
import { invoiceSettings, listClients, missingDetails } from "@/lib/monitor/invoice-data";

export default async function NewInvoicePage() {
  await requireAdmin();
  const [settings, clients] = await Promise.all([invoiceSettings(), listClients()]);
  const today = todayInLagos();
  return (
    <>
      <h1 className="mb-8 type-heading-lg">New invoice</h1>
      <InvoiceForm
        missing={missingDetails(settings.issuer)} clients={clients} dueDays={settings.dueDays} nextNumber={settings.prefix + String(settings.nextNumber).padStart(4, "0")}
        draft={{ billTo: { name: "", address: "", city: "", contact: "", tin: "" }, issued: today, due: addDays(today, settings.dueDays), currency: "NGN", vat: showRate(settings.vatBasisPoints), discount: "", notes: "", lines: [] }}
      />
    </>
  );
}
