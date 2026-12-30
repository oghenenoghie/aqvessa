import Link from "next/link";
import type { ReactNode } from "react";
import { checkNow } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { CheckStrip, Empty, HealthStatus, Section, Status, type Tone } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/monitor/auth";
import { KINDS, listDownloads, listSoftware, listSubscriptions, type Kind } from "@/lib/monitor/data";
import { ago, daysUntilLimit, formatMoney, health, monthlyRecurring, NEON_FREE_CU_HOURS, uptime } from "@/lib/monitor/metrics";
import { securityReady } from "@/lib/monitor/db";
import { urgentCount } from "@/lib/monitor/security";
import { FAILED_STATES, neonDatabases, railwayServices, sentryErrors, vercelProjects } from "@/lib/monitor/sources";

const TITLES: Record<Kind, string> = { product: "Our products", client: "Client systems", school: "School systems", internal: "Internal and demos" };

type Alert = { tone: Tone; label: string; text: string; href: string };

export default async function OverviewPage() {
  await requireAdmin();
  const [software, subs, downloads, vercel, railway, neon, sentry, urgent] = await Promise.all([
    listSoftware(), listSubscriptions(), listDownloads(), vercelProjects(), railwayServices(), neonDatabases(), sentryErrors(), securityReady().then((ready) => (ready ? urgentCount() : 0)),
  ]);
  const active = software.filter((s) => s.active);
  const state = new Map(active.map((s) => [s.id, health(s.recent.at(-1))]));
  const checked = active.filter((s) => s.url);
  const up = checked.filter((s) => state.get(s.id) === "up").length;
  const lastCheck = active.flatMap((s) => s.recent.at(-1)?.at ?? []).sort((a, b) => b.getTime() - a.getTime())[0];
  const tracked = new Set(active.map((s) => s.vercelProject));

  const alerts: Alert[] = [];
  for (const s of checked) if (state.get(s.id) === "down") alerts.push({ tone: "bad", label: "Down", text: `${s.name}: ${s.recent.at(-1)?.problem}`, href: `/admin/software/${s.id}` });
  if (urgent) alerts.push({ tone: "bad", label: "Security", text: `${urgent} critical or high ${urgent === 1 ? "problem" : "problems"} to fix`, href: "/admin/security" });
  if (neon.state === "ok") for (const d of neon.data.filter((n) => n.free)) {
    const days = daysUntilLimit(d.cuHours, d.since, d.until);
    if (days !== null) alerts.push({ tone: days < 1 ? "bad" : "warn", label: "Database", text: days === 0 ? `${d.name} has used its monthly allowance` : `${d.name} has used ${d.cuHours.toFixed(0)} of ${NEON_FREE_CU_HOURS} CU-hours. At this rate it stops in about ${Math.max(1, Math.floor(days))} days`, href: "/admin/infrastructure" });
  }
  if (vercel.state === "ok") for (const p of vercel.data.filter((v) => tracked.has(v.id) && FAILED_STATES.has(v.state ?? ""))) alerts.push({ tone: "warn", label: "Deployment", text: `${p.name}: the latest production deployment failed`, href: "/admin/infrastructure" });
  if (railway.state === "ok") for (const s of railway.data.filter((r) => FAILED_STATES.has(r.state ?? ""))) alerts.push({ tone: "warn", label: "Deployment", text: `${s.project}, ${s.service}: the latest deployment failed`, href: "/admin/infrastructure" });
  for (const s of subs) {
    if (s.status === "past_due") alerts.push({ tone: "warn", label: "Payment", text: `${s.customer}: ${s.plan} is past due`, href: "/admin/customers" });
    else if (s.status === "active" && s.daysToRenewal !== null && s.daysToRenewal <= 30) alerts.push({ tone: "warn", label: "Renewal", text: `${s.customer}: ${s.plan} ${s.daysToRenewal < 0 ? "passed its renewal date" : s.daysToRenewal === 0 ? "renews today" : `renews in ${s.daysToRenewal} days`}`, href: "/admin/customers" });
  }
  const recurring = monthlyRecurring(subs);
  const downloads30 = downloads.reduce((sum, d) => sum + d.last30, 0);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="type-heading-lg">{checked.length === 0 ? "Nothing is being checked yet" : `${up} of ${checked.length} up`}</h1>
          <p className="mt-3 type-body-sm text-ink-muted">{lastCheck ? `Last checked ${ago(lastCheck)}.` : "Add your software, then run the first check."} Checks run every 30 minutes.</p>
        </div>
        <ActionForm action={checkNow} submit="Check now" pending="Checking" />
      </div>

      <dl className="mt-8 grid grid-cols-2 border-y border-hairline lg:grid-cols-4 [&>div]:py-4 [&>div]:pr-4">
        <Figure term="Recurring each month" href="/admin/customers">{recurring.length ? recurring.map((m) => <span key={m.currency} className="block">{formatMoney(m)}</span>) : "None recorded"}</Figure>
        <Figure term="Active subscriptions" href="/admin/customers">{subs.filter((s) => s.status === "active").length}</Figure>
        <Figure term="Website downloads, 30 days" href="/admin/usage">{downloads30}</Figure>
        <Figure term="Open errors, 14 days" href="/admin/infrastructure">{sentry.state === "ok" ? `${sentry.data.length}${sentry.data.length === 25 ? "+" : ""}` : sentry.state === "off" ? "Not connected" : "Could not read"}</Figure>
      </dl>

      <div className="mt-12">
        <Section title="Needs attention">
          {alerts.length ? (
            <ul className="border-t border-hairline">
              {alerts.map((a) => (
                <li key={a.label + a.text} className="border-b border-hairline">
                  <Link href={a.href} className="grid gap-1 py-3 text-ink no-underline hover:bg-surface sm:grid-cols-[10rem_1fr]">
                    <Status tone={a.tone}>{a.label}</Status><span className="type-body-sm">{a.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing to act on in the sources that are connected.</Empty>
          )}
        </Section>

        {(Object.keys(KINDS) as Kind[]).map((kind) => {
          const rows = active.filter((s) => s.kind === kind);
          return rows.length ? (
            <Section key={kind} title={TITLES[kind]} aside="Last 48 checks, newest on the right">
              <ul className="border-t border-hairline">
                {rows.map((s) => (
                  <li key={s.id} className="border-b border-hairline">
                    <Link href={`/admin/software/${s.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 py-4 text-ink no-underline hover:bg-surface md:grid-cols-[14rem_1fr_5rem_11rem]">
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="md:order-last md:justify-self-end">{s.url ? <HealthStatus value={state.get(s.id) ?? "unchecked"} /> : <Status tone="quiet">No address</Status>}</span>
                      <CheckStrip checks={s.recent} />
                      <span className="text-right type-mono text-ink-muted">{uptime(s.passed, s.total) ?? "–"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null;
        })}
        {active.length === 0 ? <Section title="Software"><Empty>No software is tracked yet. <Link href="/admin/software" className="link">Add your software</Link>.</Empty></Section> : null}
      </div>
    </>
  );
}

function Figure({ term, href, children }: { term: string; href: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="type-body-sm text-ink-muted"><Link href={href} className="text-ink-muted underline-offset-4 hover:underline">{term}</Link></dt>
      <dd className="type-body-lg font-medium tabular-nums">{children}</dd>
    </div>
  );
}
