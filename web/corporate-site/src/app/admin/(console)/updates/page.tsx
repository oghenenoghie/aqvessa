import Link from "next/link";
import { Empty, Section, Status, Table, type Tone } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { securityReady } from "@/lib/monitor/db";
import type { Change } from "@/lib/monitor/findings";
import { ago } from "@/lib/monitor/metrics";
import { listUpdates, type UpdateGroup } from "@/lib/monitor/updates";

const CHANGE: Record<Change, [Tone, string]> = { major: ["warn", "Major"], minor: ["quiet", "Minor"], patch: ["quiet", "Patch"] };

const Updates = ({ rows, caption }: { rows: UpdateGroup[]; caption: string }) => (
  <Table caption={caption} head={["Package", "Newest", "Change", "Behind in", "Found"]}>
    {rows.map((u) => (
      <tr key={`${u.ecosystem}:${u.name}`}>
        <td className="min-w-40 font-medium [overflow-wrap:anywhere]">{u.name}<span className="block type-caption font-normal text-ink-muted">{u.ecosystem}</span></td>
        <td className="whitespace-nowrap type-mono">{u.latest}</td>
        <td><Status tone={CHANGE[u.change][0]}>{CHANGE[u.change][1]}</Status></td>
        <td className="min-w-64">
          <details>
            <summary className="cursor-pointer">{u.uses.length === 1 ? `${u.uses[0].software}, ${u.uses[0].current}` : `${new Set(u.uses.map((x) => x.softwareId)).size} systems`}</summary>
            <ul className="mt-3 grid gap-2">
              {u.uses.map((x) => <li key={x.softwareId + x.location}><Link href={`/admin/software/${x.softwareId}`} className="link">{x.software}</Link> <span className="type-mono-sm text-ink-muted">{x.current}, {x.location}</span></li>)}
            </ul>
          </details>
        </td>
        <td className="whitespace-nowrap text-ink-muted">{ago(u.foundAt)}</td>
      </tr>
    ))}
  </Table>
);

export default async function UpdatesPage() {
  await requireAdmin();
  const rows = (await securityReady()) ? await listUpdates() : [];
  const urgent = rows.filter((u) => u.fixesHole);
  const rest = rows.filter((u) => !u.fixesHole);
  return (
    <>
      <h1 className="type-heading-lg">{rows.length ? `${rows.length} ${rows.length === 1 ? "package has" : "packages have"} a newer version` : "No updates found"}</h1>
      <p className="mb-12 mt-3 max-w-prose type-body-sm text-ink-muted">Compared once a day with npm, PyPI and pub.dev. Only packages a project asks for by name are listed. A major change can break things, so test it first.</p>
      {urgent.length ? <Section title="Update these first" aside="The version in use has a critical or high vulnerability"><Updates rows={urgent} caption="Updates for packages with known vulnerabilities" /></Section> : null}
      {rest.length ? <Section title="Other updates"><Updates rows={rest} caption="Other package updates" /></Section> : null}
      {rows.length ? null : <Empty>Every package is current, or the first scan has not run yet.</Empty>}
    </>
  );
}
