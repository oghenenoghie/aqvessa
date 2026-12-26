import { db } from "@/lib/monitor/db";
import type { Billing, Check, SubscriptionStatus } from "@/lib/monitor/metrics";

export const KINDS = { product: "Our product", client: "Client system", school: "School system", internal: "Internal or demo" } as const;
export type Kind = keyof typeof KINDS;

export type Software = {
  id: string; name: string; kind: Kind; url: string | null; vercelProject: string | null; githubRepo: string | null;
  hasUsageKey: boolean; active: boolean; passed: number; total: number; recent: Check[];
};

/** Every tracked system with its last 48 checks (oldest first) and its 30-day totals. */
export async function listSoftware(): Promise<Software[]> {
  const sql = db();
  const [rows, recent] = await Promise.all([
    sql`select s.id, s.name, s.kind, s.url, s.vercel_project, s.github_repo, s.usage_key_hash is not null as has_key, s.active,
          count(c.at)::int as total, count(c.at) filter (where c.ok)::int as passed
        from software s left join checks c on c.software_id = s.id and c.at > now() - interval '30 days'
        group by s.id order by s.active desc, array_position(array['product','client','school','internal'], s.kind), lower(s.name)`,
    sql`select s.id as software_id, c.* from software s cross join lateral
          (select at, ok, status_code, response_ms, problem from checks where software_id = s.id order by at desc limit 48) c`,
  ]);
  const byId = new Map<string, Check[]>();
  for (const r of recent) byId.set(r.software_id, [toCheck(r), ...(byId.get(r.software_id) ?? [])]);
  return rows.map((r) => ({
    id: r.id, name: r.name, kind: r.kind, url: r.url, vercelProject: r.vercel_project, githubRepo: r.github_repo,
    hasUsageKey: r.has_key, active: r.active, passed: r.passed, total: r.total,
    recent: (byId.get(r.id) ?? []).sort((a, b) => a.at.getTime() - b.at.getTime()),
  }));
}

const toCheck = (r: any): Check => ({ at: r.at, ok: r.ok, statusCode: r.status_code, responseMs: r.response_ms, problem: r.problem });

export type Subscription = {
  id: string; customer: string; country: string | null; software: string | null; plan: string; amountMinor: number; currency: string;
  billing: Billing; status: SubscriptionStatus; startedOn: string; renewsOn: string | null; daysToRenewal: number | null;
};

export async function listSubscriptions(): Promise<Subscription[]> {
  const rows = await db()`
    select b.id, c.name as customer, c.country, s.name as software, b.plan, b.amount_minor, b.currency, b.billing, b.status,
      b.started_on::text, b.renews_on::text, (b.renews_on - current_date)::int as days
    from subscriptions b join customers c on c.id = b.customer_id left join software s on s.id = b.software_id
    order by (b.status = 'cancelled'), b.renews_on nulls last, lower(c.name)`;
  return rows.map((r) => ({
    id: r.id, customer: r.customer, country: r.country, software: r.software, plan: r.plan, amountMinor: Number(r.amount_minor),
    currency: r.currency, billing: r.billing, status: r.status, startedOn: r.started_on, renewsOn: r.renews_on, daysToRenewal: r.days,
  }));
}

export const listCustomers = async () => (await db()`select id, name from customers order by lower(name)`).map((r) => ({ id: r.id as string, name: r.name as string }));

export type DownloadRow = { file: string; version: string; last30: number; total: number };
export const listDownloads = async (): Promise<DownloadRow[]> =>
  (await db()`select file, version, coalesce(sum(count) filter (where day > current_date - 30), 0)::int as last30, sum(count)::int as total
    from downloads group by file, version order by file, version desc`) as unknown as DownloadRow[];

export type UsageRow = { softwareId: string; name: string; day: string; activeUsers: number; signUps: number };
export const listUsage = async (): Promise<UsageRow[]> =>
  (await db()`select u.software_id, s.name, u.day::text, u.active_users, u.sign_ups from usage_daily u join software s on s.id = u.software_id
    where u.day > current_date - 30 order by lower(s.name), u.day`).map((r) => ({ softwareId: r.software_id, name: r.name, day: r.day, activeUsers: r.active_users, signUps: r.sign_ups }));
