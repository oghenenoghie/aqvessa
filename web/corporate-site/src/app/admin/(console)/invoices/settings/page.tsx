import { saveInvoiceSettings } from "@/app/admin/invoice-actions";
import { ActionForm } from "@/components/admin/action-form";
import { control, FieldRow, Section } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { showRate, type Issuer } from "@/lib/monitor/invoice";
import { invoiceSettings } from "@/lib/monitor/invoice-data";

const COMPANY: [keyof Issuer, string][] = [
  ["address", "Registered address"], ["city", "City, state and country"], ["rcNumber", "RC number"], ["tin", "TIN"],
  ["email", "Email"], ["website", "Website"], ["phone", "Phone"], ["headerLine", "Line under the word INVOICE"],
];
const BANK: [keyof Issuer, string][] = [["bankName", "Bank"], ["accountName", "Account name"], ["accountNumber", "Account number"]];
// The same details that missingDetails asks for.
const REQUIRED = new Set<keyof Issuer>(["address", "bankName", "accountName", "accountNumber"]);

export default async function InvoiceSettingsPage() {
  await requireAdmin();
  const s = await invoiceSettings();
  const field = ([name, label]: [keyof Issuer, string]) => (
    <FieldRow key={name} label={REQUIRED.has(name) ? label : `${label} (optional)`} name={name}><input required={REQUIRED.has(name)} id={name} name={name} defaultValue={s.issuer[name]} autoComplete="off" className={control} /></FieldRow>
  );
  return (
    <>
      <h1 className="type-heading-lg">Invoice settings</h1>
      <p className="mb-8 mt-3 max-w-prose type-body-sm text-ink-muted">These print on each new invoice. An invoice you have already issued keeps the details it was issued with.</p>
      <ActionForm keep action={saveInvoiceSettings} submit="Save settings" pending="Saving" variant="primary" className="gap-0 [&>div:last-child]:mt-8">
        <Section title="Company"><div className="grid gap-4 sm:grid-cols-2">{COMPANY.map(field)}</div></Section>
        <Section title="Payment details"><div className="grid gap-4 sm:grid-cols-2">{BANK.map(field)}</div></Section>
        <Section title="Defaults and numbering">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <FieldRow label="VAT rate, %" name="vat"><input id="vat" name="vat" required inputMode="decimal" defaultValue={showRate(s.vatBasisPoints)} className={control} /></FieldRow>
            <FieldRow label="Days to pay" name="dueDays"><input id="dueDays" name="dueDays" required inputMode="numeric" defaultValue={s.dueDays} className={control} /></FieldRow>
            <FieldRow label="Number prefix" name="prefix"><input id="prefix" name="prefix" maxLength={12} defaultValue={s.prefix} className={control} /></FieldRow>
            <FieldRow label="Next number" name="nextNumber"><input id="nextNumber" name="nextNumber" required inputMode="numeric" defaultValue={s.nextNumber} className={control} /></FieldRow>
          </div>
        </Section>
      </ActionForm>
    </>
  );
}
