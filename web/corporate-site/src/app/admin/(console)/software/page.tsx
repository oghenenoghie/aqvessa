import Link from "next/link";
import { addSoftware, importProjects } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { KindOptions, SoftwareFields } from "@/components/admin/software-fields";
import { control, Empty, FromSource, HealthStatus, Section, Status, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { KINDS, listSoftware } from "@/lib/monitor/data";
import { ago, health, uptime } from "@/lib/monitor/metrics";
import { vercelProjects } from "@/lib/monitor/sources";

export default async function SoftwarePage() {
  await requireAdmin();
  const [software, vercel] = await Promise.all([listSoftware(), vercelProjects()]);
  const tracked = new Set(software.map((s) => s.vercelProject));
  return (
    <>
      <h1 className="mb-8 type-heading-lg">Software</h1>
      <Section title="Tracked" aside={`${software.length} in total`}>
        {software.length ? (
          <Table caption="Tracked software" head={["Name", "Status", "Type", ["Uptime, 30 days", "right"], ["Last answer", "right"]]}>
            {software.map((s) => {
              const last = s.recent.at(-1);
              return (
                <tr key={s.id}>
                  <td className="min-w-36"><Link href={`/admin/software/${s.id}`} className="link [overflow-wrap:anywhere]">{s.name}</Link></td>
                  <td>{!s.active ? <Status tone="quiet">Paused</Status> : s.url ? <HealthStatus value={health(last)} /> : <Status tone="quiet">No address</Status>}</td>
                  <td className="whitespace-nowrap text-ink-muted">{KINDS[s.kind]}</td>
                  <td className="text-right type-mono">{uptime(s.passed, s.total) ?? "–"}</td>
                  <td className="text-right type-mono">{last?.responseMs != null ? `${last.responseMs} ms` : "–"}</td>
                </tr>
              );
            })}
          </Table>
        ) : <Empty>No software is tracked yet. Choose from Vercel below, or add one by hand.</Empty>}
      </Section>

      <Section title="Add from Vercel">
        <FromSource source={vercel} name="Vercel">
          {(projects) => {
            const left = projects.filter((p) => !tracked.has(p.id));
            if (left.length === 0) return <Empty>Every Vercel project is tracked.</Empty>;
            return (
              <ActionForm action={importProjects} submit="Add chosen projects" pending="Adding">
                <Table caption="Vercel projects that are not tracked" head={["Add", "Project", "Type", "Updated"]}>
                  {left.map((p) => (
                    <tr key={p.id}>
                      <td><input type="checkbox" name="project" value={p.id} aria-label={`Add ${p.name}`} className="size-5 accent-brand" /></td>
                      <td><span className="font-medium">{p.name}</span><span className="block break-all type-caption text-ink-muted">{p.url ?? "No public address"}</span></td>
                      <td><select name={`kind-${p.id}`} aria-label={`Type of ${p.name}`} defaultValue="internal" className={`${control} min-w-40`}><KindOptions /></select></td>
                      <td className="whitespace-nowrap text-ink-muted">{p.updatedAt ? ago(p.updatedAt) : "–"}</td>
                    </tr>
                  ))}
                </Table>
              </ActionForm>
            );
          }}
        </FromSource>
      </Section>

      <Section title="Add by hand"><ActionForm action={addSoftware} submit="Add software" pending="Adding"><SoftwareFields /></ActionForm></Section>
    </>
  );
}
