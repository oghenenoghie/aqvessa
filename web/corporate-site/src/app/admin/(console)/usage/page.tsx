import Link from "next/link";
import { switchInstaller } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { LineChart } from "@/components/admin/line-chart";
import { Empty, Section, Status, Table } from "@/components/admin/ui";
import { INSTALLERS } from "@/content/installers";
import { formatDate } from "@/lib/dates";
import { requireAdmin } from "@/lib/monitor/auth";
import { listDownloads, listSoftware, listUsage } from "@/lib/monitor/data";
import { installersOff } from "@/lib/monitor/installers";
import { releaseDownloads } from "@/lib/monitor/sources";

export default async function UsagePage() {
  await requireAdmin();
  const [usage, downloads, software, off] = await Promise.all([listUsage(), listDownloads(), listSoftware(), installersOff()]);
  const releases = await releaseDownloads([...new Set(software.flatMap((s) => s.githubRepo ?? []))]);
  const products = [...new Set(usage.map((u) => u.softwareId))].map((id) => usage.filter((u) => u.softwareId === id));
  return (
    <>
      <h1 className="mb-8 type-heading-lg">Downloads and usage</h1>
      <Section title="Downloads on our websites" aside="A change shows here straight away, and on the Plutus website within a few minutes">
        <Table caption="Installers on our websites" head={["Installer", "Download", ["Last 30 days", "right"], ["All time", "right"]]}>
          {INSTALLERS.map((i) => {
            const counts = downloads.filter((d) => d.file === i.slug);
            const isOff = off.has(i.slug);
            return (
              <tr key={i.slug}>
                <td className="min-w-36 font-medium">{i.name}<span className="block type-caption font-normal text-ink-muted">Version {i.version}</span></td>
                <td className="min-w-36"><div className="grid gap-3">
                  {isOff ? <Status tone="quiet">Off</Status> : <Status tone="good">On</Status>}
                  <ActionForm action={switchInstaller} submit={isOff ? "Turn on" : "Turn off"} pending="Saving" label={`${isOff ? "Turn on" : "Turn off"} ${i.name}`}>
                    <input type="hidden" name="file" value={i.slug} />
                    <input type="hidden" name="to" value={isOff ? "on" : "off"} />
                  </ActionForm>
                </div></td>
                <td className="text-right type-mono">{counts.reduce((sum, d) => sum + d.last30, 0)}</td>
                <td className="text-right type-mono">{counts.reduce((sum, d) => sum + d.total, 0)}</td>
              </tr>
            );
          })}
        </Table>
      </Section>
      <Section title="Active users" aside="Last 30 days">
        {products.length ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {products.map((rows) => {
              const last = rows.at(-1);
              const byDay = new Map(rows.map((r) => [r.day, r.activeUsers]));
              const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * 86_400_000).toISOString().slice(0, 10));
              return (
                <div key={rows[0].softwareId} className="grid gap-2">
                  <LineChart name={rows[0].name} unit="active users" points={days.map((day) => ({ label: formatDate(day), value: byDay.get(day) ?? null }))} />
                  <p className="type-body-sm text-ink-muted">{rows.reduce((sum, r) => sum + r.signUps, 0)} sign-ups in 30 days. Last report {last ? formatDate(last.day) : "none"}.</p>
                </div>
              );
            })}
          </div>
        ) : <Empty>No software reports its usage yet. Open one in <Link href="/admin/software" className="link">Software</Link> and create a key.</Empty>}
      </Section>
      <Section title="Installers on GitHub" aside="All time">
        {releases.length ? (
          <Table caption="Installer downloads from GitHub releases" head={["Repository", ["Downloads", "right"]]}>
            {releases.map((r) => <tr key={r.repo}><td>{r.repo}</td><td className="text-right type-mono">{r.total ?? "Could not read"}</td></tr>)}
          </Table>
        ) : <Empty>Add a GitHub repository to a system in <Link href="/admin/software" className="link">Software</Link> to count its installers.</Empty>}
      </Section>
    </>
  );
}
