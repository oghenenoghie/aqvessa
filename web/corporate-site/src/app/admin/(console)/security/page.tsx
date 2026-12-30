import Link from "next/link";
import { dismissFinding } from "@/app/admin/security-actions";
import { ActionForm } from "@/components/admin/action-form";
import { control, Empty, Section, Status, Table, type Tone } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { securityReady } from "@/lib/monitor/db";
import type { CheckName, Severity } from "@/lib/monitor/findings";
import { ago } from "@/lib/monitor/metrics";
import { listCoverage, listFindings, type Coverage, type FindingRow } from "@/lib/monitor/security";

const TONES: Record<Severity, [Tone, string]> = { critical: ["bad", "Critical"], high: ["bad", "High"], medium: ["warn", "Medium"], low: ["quiet", "Low"] };
const LABELS: Record<CheckName, string> = { packages: "Packages", secrets: "Secrets", code: "Code", site: "Live site", database: "Database" };
const COLUMNS: CheckName[] = ["packages", "secrets", "code", "site"];

function Findings({ rows, caption }: { rows: FindingRow[]; caption: string }) {
  return (
    <Table caption={caption} head={["Severity", "Problem", "System", "Found"]}>
      {rows.map((f) => (
        <tr key={f.id}>
          <td><Status tone={TONES[f.severity][0]}>{TONES[f.severity][1]}</Status></td>
          <td className="min-w-72">
            <details>
              <summary className="cursor-pointer [overflow-wrap:anywhere]">{f.title}</summary>
              <div className="mt-3 grid max-w-prose gap-3 text-ink-muted [overflow-wrap:anywhere]">
                <p className="text-ink">{f.fix}</p>
                <p>{f.detail}</p>
                <p className="type-mono-sm">{f.location}</p>
                <ActionForm action={dismissFinding} submit="Dismiss" pending="Dismissing" label={`Dismiss ${f.title}`}>
                  <input type="hidden" name="id" value={f.id} />
                  <input name="reason" required maxLength={200} aria-label="Reason for dismissing" placeholder="Reason for dismissing" className={control} />
                </ActionForm>
              </div>
            </details>
          </td>
          <td><Link href={`/admin/software/${f.softwareId}`} className="link">{f.software}</Link><span className="block type-caption text-ink-muted">{LABELS[f.check]}</span></td>
          <td className="whitespace-nowrap text-ink-muted">{ago(f.firstSeen)}</td>
        </tr>
      ))}
    </Table>
  );
}

function Covered({ system, check }: { system: Coverage; check: CheckName }) {
  if (check === "site" ? !system.url : !system.repo) return <Status tone="quiet">{check === "site" ? "No address" : "No repository"}</Status>;
  const last = system.checks.find((c) => c.check === check);
  if (!last) return <Status tone="quiet">Not scanned yet</Status>;
  if (last.problem) return <span className="text-signal-warning">{last.problem}</span>;
  // The scan is daily, so two missed days means that it has stopped.
  const stale = !last.succeededAt || Date.now() - last.succeededAt.getTime() > 3 * 86_400_000;
  return <Status tone={stale ? "warn" : "good"}>{last.succeededAt ? ago(last.succeededAt) : "Never finished"}</Status>;
}

export default async function SecurityPage() {
  await requireAdmin();
  if (!(await securityReady())) return <><h1 className="mb-8 type-heading-lg">Security</h1><Empty>The security tables are not in the database yet. The README says how to add them.</Empty></>;
  const [findings, coverage] = await Promise.all([listFindings(), listCoverage()]);
  const urgent = findings.filter((f) => f.severity === "critical" || f.severity === "high");
  const later = findings.filter((f) => !urgent.includes(f) && f.check !== "code");
  const code = findings.filter((f) => !urgent.includes(f) && f.check === "code");
  const scanned = coverage.some((c) => c.checks.length);
  return (
    <>
      <h1 className="type-heading-lg">{!scanned ? "Nothing has been scanned yet" : urgent.length ? `${urgent.length} to fix first` : "Nothing urgent"}</h1>
      <p className="mb-12 mt-3 max-w-prose type-body-sm text-ink-muted">Packages, secrets, code and live sites are scanned once a day. A problem leaves this list when a scan no longer finds it.</p>
      <Section title="Fix first" aside="Critical and high">
        {urgent.length ? <Findings rows={urgent} caption="Critical and high findings" /> : <Empty>{scanned ? "No critical or high problems are open." : "The first scan fills this in."}</Empty>}
      </Section>
      {later.length ? <Section title="Then these" aside="Medium and low"><Findings rows={later} caption="Medium and low findings" /></Section> : null}
      {code.length ? (
        <Section title="Code to review" aside={`${code.length} places. Often harmless, and never alerted`}>
          <details><summary className="cursor-pointer py-2 type-body-sm">Show them</summary><Findings rows={code} caption="Code to review" /></details>
        </Section>
      ) : null}
      <Section title="Coverage" aside="Last finished scan">
        <Table caption="What is scanned for each system" head={["System", ...COLUMNS.map((c) => LABELS[c])]}>
          {coverage.map((s) => (
            <tr key={s.id}>
              <td className="min-w-36 font-medium"><Link href={`/admin/software/${s.id}`} className="link">{s.name}</Link></td>
              {COLUMNS.map((c) => <td key={c}><Covered system={s} check={c} /></td>)}
            </tr>
          ))}
        </Table>
      </Section>
    </>
  );
}
