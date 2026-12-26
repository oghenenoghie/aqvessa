import Link from "next/link";
import { LineChart } from "@/components/admin/line-chart";
import { Empty, Section, Table } from "@/components/admin/ui";
import { OFFLINE_CBT } from "@/content/offline-cbt";
import { formatDate } from "@/lib/dates";
import { requireAdmin } from "@/lib/monitor/auth";
import { listDownloads, listSoftware, listUsage } from "@/lib/monitor/data";
import { releaseDownloads } from "@/lib/monitor/sources";

const fileName = (slug: string) => {
  const app = OFFLINE_CBT.apps.find((a) => a.download.slug === slug);
  return app ? `Offline CBT, ${app.name}` : slug;
};

export default async function UsagePage() {
  await requireAdmin();
  const [usage, downloads, software] = await Promise.all([listUsage(), listDownloads(), listSoftware()]);
  const releases = await releaseDownloads([...new Set(software.flatMap((s) => s.githubRepo ?? []))]);
  const products = [...new Set(usage.map((u) => u.softwareId))].map((id) => usage.filter((u) => u.softwareId === id));
  return (
    <>
      <h1 className="mb-8 type-heading-lg">Usage and downloads</h1>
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
      <Section title="Downloads from this website">
        {downloads.length ? (
          <Table caption="Downloads from this website" head={["File", "Version", ["Last 30 days", "right"], ["All time", "right"]]}>
            {downloads.map((d) => <tr key={d.file + d.version}><td className="font-medium">{fileName(d.file)}</td><td className="type-mono">{d.version}</td><td className="text-right type-mono">{d.last30}</td><td className="text-right type-mono">{d.total}</td></tr>)}
          </Table>
        ) : <Empty>No downloads counted yet. Counting starts when this version of the website goes live.</Empty>}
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
