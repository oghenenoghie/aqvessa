import { notFound } from "next/navigation";
import { createUsageKey, updateSoftware } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { LineChart } from "@/components/admin/line-chart";
import { SoftwareFields } from "@/components/admin/software-fields";
import { CheckStrip, Empty, HealthStatus, Section, Status, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { KINDS, listSoftware } from "@/lib/monitor/data";
import { health, uptime } from "@/lib/monitor/metrics";
import { SITE } from "@/lib/site";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

export default async function SoftwareDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const s = (await listSoftware()).find((item) => item.id === id);
  if (!s) notFound();
  return (
    <>
      <div className="mb-8 grid gap-3">
        <h1 className="type-heading-lg break-words">{s.name}</h1>
        <p className="flex flex-wrap gap-x-6 gap-y-1 type-body-sm text-ink-muted">
          {s.active ? <HealthStatus value={health(s.recent.at(-1))} /> : <Status tone="quiet">Paused</Status>}
          <span>{KINDS[s.kind]}</span>
          <span>Uptime, 30 days: {uptime(s.passed, s.total) ?? "no checks yet"}</span>
          {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="link break-all">{s.url}</a> : null}
        </p>
      </div>
      <Section title="Last 48 checks" aside="Times are Lagos time">
        {s.recent.length ? (
          <div className="grid gap-4">
            <CheckStrip checks={s.recent} />
            <LineChart name="Time to answer" unit="ms" points={s.recent.map((c) => ({ label: when.format(c.at), value: c.ok ? c.responseMs : null }))} />
            <details>
              <summary className="cursor-pointer py-2 type-body-sm">Show each check</summary>
              <Table caption="Each check, newest first" head={["Time", "Result", ["Time to answer", "right"]]}>
                {s.recent.toReversed().map((c) => (
                  <tr key={c.at.toISOString()}>
                    <td className="whitespace-nowrap">{when.format(c.at)}</td>
                    <td>{c.ok ? <Status tone="good">Up</Status> : <Status tone="bad">{c.problem}</Status>}</td>
                    <td className="text-right type-mono">{c.responseMs == null ? "–" : `${c.responseMs} ms`}</td>
                  </tr>
                ))}
              </Table>
            </details>
          </div>
        ) : <Empty>{s.url ? "No checks yet. Use Check now on the overview." : "Add an address below to start checking."}</Empty>}
      </Section>
      <Section title="Usage reporting">
        <div className="grid gap-4 type-body-sm text-ink-muted">
          <p className="max-w-prose">{s.hasUsageKey ? "This software has a key. Creating another replaces it." : "Create a key, then have this software send its daily totals. Send totals only, never names, emails or user IDs."}</p>
          <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] rounded-md border border-hairline bg-surface-sunk p-4 type-mono-sm text-ink">{`POST ${SITE.url}/api/monitor/usage\nAuthorization: Bearer <key>\n\n{ "day": "2026-12-26", "activeUsers": 0, "signUps": 0 }`}</pre>
          <ActionForm action={createUsageKey} submit={s.hasUsageKey ? "Replace key" : "Create key"} pending="Creating"><input type="hidden" name="id" value={s.id} /></ActionForm>
        </div>
      </Section>
      <Section title="Edit">
        <ActionForm action={updateSoftware} submit="Save changes" pending="Saving">
          <input type="hidden" name="id" value={s.id} />
          <SoftwareFields software={s} />
          <label className="flex min-h-11 items-center gap-3 type-body-sm"><input type="checkbox" name="active" defaultChecked={s.active} className="size-5 accent-brand" />Keep checking this software</label>
        </ActionForm>
      </Section>
    </>
  );
}
