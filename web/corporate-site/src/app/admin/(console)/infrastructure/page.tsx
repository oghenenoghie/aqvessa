import { FromSource, Empty, Section, Status, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { ago, daysUntilLimit, NEON_FREE_CU_HOURS } from "@/lib/monitor/metrics";
import { FAILED_STATES, neonDatabases, railwayServices, sentryErrors, vercelProjects } from "@/lib/monitor/sources";
import { cn } from "@/lib/utils";

function Deployment({ state }: { state: string | null }) {
  if (!state) return <Status tone="quiet">None</Status>;
  if (FAILED_STATES.has(state)) return <Status tone="bad">{state === "CRASHED" ? "Crashed" : "Failed"}</Status>;
  if (state === "READY" || state === "SUCCESS") return <Status tone="good">Live</Status>;
  if (state === "SLEEPING") return <Status tone="quiet">Asleep</Status>;
  if (state === "REMOVED" || state === "CANCELED") return <Status tone="quiet">{state === "REMOVED" ? "Removed" : "Cancelled"}</Status>;
  return <Status tone="warn">In progress</Status>;
}

const when = (at: Date | null) => (at ? ago(at) : "–");

export default async function InfrastructurePage() {
  await requireAdmin();
  const [errors, neon, vercel, railway] = await Promise.all([sentryErrors(), neonDatabases(), vercelProjects(), railwayServices()]);
  const failedFirst = <T extends { state: string | null; at: Date | null }>(rows: T[]) =>
    rows.toSorted((a, b) => Number(FAILED_STATES.has(b.state ?? "")) - Number(FAILED_STATES.has(a.state ?? "")) || (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  return (
    <>
      <h1 className="mb-8 type-heading-lg">Hosting and errors</h1>
      <Section title="Errors" aside="Unresolved in Sentry, last 14 days">
        <FromSource source={errors} name="Sentry">
          {(rows) => rows.length ? (
            <Table caption="Unresolved errors" head={["Error", "Software", ["Times", "right"], ["People", "right"], "Last seen"]}>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="min-w-64 break-words">{e.url ? <a href={e.url} target="_blank" rel="noopener noreferrer" className="link">{e.title}</a> : e.title}</td>
                  <td className="whitespace-nowrap">{e.project}</td><td className="text-right type-mono">{e.count}</td><td className="text-right type-mono">{e.users}</td>
                  <td className="whitespace-nowrap text-ink-muted">{when(e.lastSeen)}</td>
                </tr>
              ))}
            </Table>
          ) : <Empty>No unresolved errors in Sentry. Only software that has Sentry installed can report here.</Empty>}
        </FromSource>
      </Section>
      <Section title="Databases" aside={`Neon stops a free database at ${NEON_FREE_CU_HOURS} CU-hours a month`}>
        <FromSource source={neon} name="Neon">
          {(rows) => (
            <Table caption="Neon databases" head={["Database", "Compute this month", "Outlook", "Last active"]}>
              {rows.map((d) => {
                const days = d.free ? daysUntilLimit(d.cuHours, d.since, d.until) : null;
                return (
                  <tr key={d.id}>
                    <td className="font-medium">{d.name}</td>
                    <td className="min-w-48">
                      <span className="type-mono">{d.cuHours.toFixed(1)}{d.free ? ` of ${NEON_FREE_CU_HOURS}` : ""}</span>
                      {d.free ? <svg aria-hidden="true" className="mt-2 block h-1 w-full"><rect width="100%" height="4" rx="2" className="fill-hairline" /><rect width={`${Math.min(100, d.cuHours)}%`} height="4" rx="2" className={cn(days === null ? "fill-ink-muted" : "fill-signal-warning")} /></svg> : null}
                    </td>
                    <td>{!d.free ? <Status tone="quiet">Paid plan</Status> : days === null ? <Status tone="good">Lasts the month</Status> : days === 0 ? <Status tone="bad">Allowance used</Status> : <Status tone="warn">Stops in about {Math.max(1, Math.floor(days))} days</Status>}</td>
                    <td className="whitespace-nowrap text-ink-muted">{when(d.lastActive)}</td>
                  </tr>
                );
              })}
            </Table>
          )}
        </FromSource>
      </Section>
      <Section title="Vercel" aside="Latest production deployment">
        <FromSource source={vercel} name="Vercel">
          {(rows) => (
            <Table caption="Vercel projects" head={["Project", "Deployment", "When"]}>
              {failedFirst(rows).map((p) => <tr key={p.id}><td className="font-medium">{p.name}</td><td><Deployment state={p.state} /></td><td className="whitespace-nowrap text-ink-muted">{when(p.at)}</td></tr>)}
            </Table>
          )}
        </FromSource>
      </Section>
      <Section title="Railway" aside="Latest deployment">
        <FromSource source={railway} name="Railway">
          {(rows) => (
            <Table caption="Railway services" head={["Project", "Service", "Deployment", "When"]}>
              {failedFirst(rows).map((r) => <tr key={`${r.project}/${r.service}`}><td className="font-medium">{r.project}</td><td>{r.service}</td><td><Deployment state={r.state} /></td><td className="whitespace-nowrap text-ink-muted">{when(r.at)}</td></tr>)}
            </Table>
          )}
        </FromSource>
      </Section>
    </>
  );
}
