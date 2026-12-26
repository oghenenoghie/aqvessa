import { addSubscription, deleteSubscription, updateSubscription } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { control, Empty, FieldRow, Section, Status, Table, type Tone } from "@/components/admin/ui";
import { formatDate } from "@/lib/dates";
import { requireAdmin } from "@/lib/monitor/auth";
import { listCustomers, listSoftware, listSubscriptions } from "@/lib/monitor/data";
import { CURRENCIES, formatMoney, monthlyRecurring, type SubscriptionStatus } from "@/lib/monitor/metrics";

const STATUS: Record<SubscriptionStatus, [Tone, string]> = { active: ["good", "Active"], trial: ["quiet", "Trial"], past_due: ["warn", "Past due"], cancelled: ["quiet", "Cancelled"] };
const PER = { month: " a month", year: " a year", once: " once" } as const;
const StatusOptions = () => Object.entries(STATUS).map(([value, [, label]]) => <option key={value} value={value}>{label}</option>);

export default async function CustomersPage() {
  await requireAdmin();
  const [subs, customers, software] = await Promise.all([listSubscriptions(), listCustomers(), listSoftware()]);
  const recurring = monthlyRecurring(subs);
  return (
    <>
      <h1 className="type-heading-lg">Customers and revenue</h1>
      <p className="mb-8 mt-3 max-w-prose type-body-sm text-ink-muted">These figures come from what you enter here. No payment provider is connected.</p>
      <Section title="Recurring each month">
        {recurring.length ? (
          <>
            <ul className="flex flex-wrap gap-x-12 gap-y-4">{recurring.map((m) => <li key={m.currency} className="type-heading-md tabular-nums">{formatMoney(m)}</li>)}</ul>
            <p className="mt-3 max-w-prose type-body-sm text-ink-muted">Active subscriptions only. Yearly plans count as one twelfth. Trials, past due and one-off payments are left out, and currencies are not added together.</p>
          </>
        ) : <Empty>No active monthly or yearly subscription is recorded.</Empty>}
      </Section>
      <Section title="Subscriptions and licences" aside={`${customers.length} ${customers.length === 1 ? "customer" : "customers"}`}>
        {subs.length ? (
          <Table caption="Subscriptions and licences" head={["Customer", "Plan", ["Amount", "right"], "Status", "Renews", "Change"]}>
            {subs.map((s) => (
              <tr key={s.id}>
                <td className="font-medium">{s.customer}{s.country ? <span className="block type-caption font-normal text-ink-muted">{s.country}</span> : null}</td>
                <td>{s.plan}{s.software ? <span className="block type-caption text-ink-muted">{s.software}</span> : null}</td>
                <td className="whitespace-nowrap text-right type-mono">{formatMoney({ currency: s.currency, minor: s.amountMinor })}<span className="block type-caption text-ink-muted">{PER[s.billing]}</span></td>
                <td><Status tone={STATUS[s.status][0]}>{STATUS[s.status][1]}</Status></td>
                <td className="whitespace-nowrap">{s.renewsOn ? formatDate(s.renewsOn) : "–"}</td>
                <td className="min-w-28">
                  <details>
                    <summary className="cursor-pointer link">Edit</summary>
                    <div className="mt-4 grid w-56 gap-6">
                      <ActionForm action={updateSubscription} submit="Save" pending="Saving">
                        <input type="hidden" name="id" value={s.id} />
                        <FieldRow label="Status" name={`status-${s.id}`}><select id={`status-${s.id}`} name="status" defaultValue={s.status} className={control}><StatusOptions /></select></FieldRow>
                        <FieldRow label="Renews on" name={`renews-${s.id}`}><input id={`renews-${s.id}`} name="renews" type="date" defaultValue={s.renewsOn ?? ""} className={control} /></FieldRow>
                      </ActionForm>
                      <ActionForm action={deleteSubscription} submit="Delete entry" pending="Deleting">
                        <input type="hidden" name="id" value={s.id} />
                        <label className="flex items-start gap-3 type-body-sm"><input type="checkbox" name="sure" className="size-5 flex-none accent-brand" />Delete for good. To keep the history, use Cancelled.</label>
                      </ActionForm>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </Table>
        ) : <Empty>No subscription or licence is recorded yet. Add the first one below.</Empty>}
      </Section>
      <Section title="Add a subscription or licence">
        <ActionForm action={addSubscription} submit="Add" pending="Adding">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FieldRow label="Customer" name="customer"><input id="customer" name="customer" list="known-customers" required maxLength={120} autoComplete="off" className={control} /><datalist id="known-customers">{customers.map((c) => <option key={c.id} value={c.name} />)}</datalist></FieldRow>
            <FieldRow label="Country (optional)" name="country"><input id="country" name="country" maxLength={60} className={control} /></FieldRow>
            <FieldRow label="Software" name="software"><select id="software" name="software" className={control}><option value="">Not linked</option>{software.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></FieldRow>
            <FieldRow label="Plan or licence" name="plan"><input id="plan" name="plan" required maxLength={80} className={control} /></FieldRow>
            <FieldRow label="Amount" name="amount"><input id="amount" name="amount" required inputMode="decimal" className={control} /></FieldRow>
            <FieldRow label="Currency" name="currency"><select id="currency" name="currency" className={control}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></FieldRow>
            <FieldRow label="Billed" name="billing"><select id="billing" name="billing" className={control}><option value="month">Monthly</option><option value="year">Yearly</option><option value="once">Once</option></select></FieldRow>
            <FieldRow label="Status" name="status"><select id="status" name="status" defaultValue="active" className={control}><StatusOptions /></select></FieldRow>
            <FieldRow label="Started on" name="started"><input id="started" name="started" type="date" required className={control} /></FieldRow>
            <FieldRow label="Renews on (optional)" name="renews"><input id="renews" name="renews" type="date" className={control} /></FieldRow>
          </div>
        </ActionForm>
      </Section>
    </>
  );
}
