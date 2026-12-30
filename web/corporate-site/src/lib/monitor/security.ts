import { sendMail } from "@/lib/mailer";
import { db } from "@/lib/monitor/db";
import type { CheckName, CheckResult, Severity, Target } from "@/lib/monitor/findings";
import { issueBody, supabaseFindings, weeklyDue } from "@/lib/monitor/security-rules";
import { sendUpdates } from "@/lib/monitor/updates";
import { CONTACT, SITE } from "@/lib/site";

export const scanTargets = async (): Promise<Target[]> =>
  (await db()`select id, url, github_repo as repo from software where active and (url is not null or github_repo is not null) order by id`) as unknown as Target[];

/** Saves one system's results. A finding that is gone is marked fixed only when its check finished. */
export async function saveReport(softwareId: string, results: readonly CheckResult[]) {
  await db().begin(async (sql) => {
    for (const { check, findings, problem } of results) {
      await sql`insert into scan_targets (software_id, check_name, succeeded_at, problem) values (${softwareId}, ${check}, ${problem ? null : new Date()}, ${problem})
        on conflict (software_id, check_name) do update set attempted_at = now(), succeeded_at = coalesce(excluded.succeeded_at, scan_targets.succeeded_at), problem = excluded.problem`;
      if (problem) continue;
      for (const f of findings) {
        // A problem that comes back counts as new, so it raises an alert and an issue again. A dismissal stays.
        await sql`insert into findings (software_id, check_name, fingerprint, severity, title, detail, location, fix)
          values (${softwareId}, ${check}, ${f.fingerprint}, ${f.severity}, ${f.title}, ${f.detail}, ${f.location}, ${f.fix})
          on conflict (software_id, check_name, fingerprint) do update set severity = excluded.severity, title = excluded.title, detail = excluded.detail,
            location = excluded.location, fix = excluded.fix, last_seen = now(),
            first_seen = case when findings.fixed_at is null then findings.first_seen else now() end,
            alerted_at = case when findings.fixed_at is null then findings.alerted_at end,
            issue_number = case when findings.fixed_at is null then findings.issue_number end,
            fixed_at = null`;
      }
      await sql`update findings set fixed_at = now() where software_id = ${softwareId} and check_name = ${check} and fixed_at is null
        and not (fingerprint = any(${findings.map((f) => f.fingerprint)}::text[]))`;
    }
  });
}

/** Supabase's own security advice: open tables, missing access rules and the like. Kept under the first system named after the project. */
async function checkSupabase() {
  const key = process.env.MONITOR_SUPABASE_TOKEN;
  if (!key) return;
  const read = async (path: string) => {
    const res = await fetch(`https://api.supabase.com/v1/${path}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Supabase answered with ${res.status}`);
    return res.json();
  };
  for (const project of await read("projects")) {
    const [software] = await db()`select id from software where active and lower(name) = ${String(project.name).toLowerCase()} order by id limit 1`;
    if (!software) continue;
    const result: CheckResult = await read(`projects/${encodeURIComponent(project.id)}/advisors/security`).then(
      (advice) => ({ check: "database", findings: supabaseFindings(advice, project.name), problem: null }),
      () => ({ check: "database", findings: [], problem: "Supabase did not give its advice" }),
    );
    await saveReport(software.id, [result]);
  }
}

export type FindingRow = {
  id: string; softwareId: string; software: string; check: CheckName; severity: Severity; title: string; detail: string; location: string; fix: string;
  firstSeen: Date; issue: number | null;
};

const ORDER = ["critical", "high", "medium", "low"];
const toRow = (r: any): FindingRow => ({
  id: r.id, softwareId: r.software_id, software: r.software, check: r.check_name, severity: r.severity, title: r.title, detail: r.detail,
  location: r.location, fix: r.fix, firstSeen: r.first_seen, issue: r.issue_number,
});

export const listFindings = async (): Promise<FindingRow[]> =>
  (await db()`select f.*, s.name as software from findings f join software s on s.id = f.software_id
    where s.active and f.fixed_at is null and f.dismissed_at is null
    order by array_position(${ORDER}::text[], f.severity), f.first_seen desc, f.id`).map(toRow);

export type Coverage = { id: string; name: string; repo: string | null; url: string | null; checks: { check: CheckName; succeededAt: Date | null; problem: string | null }[] };

export async function listCoverage(): Promise<Coverage[]> {
  const [software, checks] = await Promise.all([
    db()`select id, name, github_repo, url from software where active order by lower(name)`,
    db()`select software_id, check_name, succeeded_at, problem from scan_targets where check_name <> 'updates'`,
  ]);
  return software.map((s) => ({
    id: s.id, name: s.name, repo: s.github_repo, url: s.url,
    checks: checks.filter((c) => c.software_id === s.id).map((c) => ({ check: c.check_name, succeededAt: c.succeeded_at, problem: c.problem })),
  }));
}

export const urgentCount = async (): Promise<number> =>
  (await db()`select count(*)::int as n from findings f join software s on s.id = f.software_id
    where s.active and f.fixed_at is null and f.dismissed_at is null and f.severity in ('critical','high')`)[0].n;

/** GitHub issues, in a private repository only. An issue lists the hole, so a public repository is refused. */
async function syncIssues(): Promise<string> {
  const key = process.env.MONITOR_ISSUES_TOKEN;
  const repo = process.env.MONITOR_ISSUES_REPO;
  if (!key || !repo) return "off";
  const call = async (path: string, method = "GET", body?: unknown) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method, cache: "no-store", signal: AbortSignal.timeout(15_000), body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
    });
    if (!res.ok) throw new Error(`GitHub answered with ${res.status}`);
    return res.json();
  };
  if ((await call("")).private !== true) throw new Error("MONITOR_ISSUES_REPO is not private, so no issue was created");
  const closing = await db()`select id, issue_number, fixed_at from findings where issue_number is not null and issue_closed_at is null and (fixed_at is not null or dismissed_at is not null) limit 50`;
  for (const f of closing) {
    await call(`/issues/${f.issue_number}`, "PATCH", { state: "closed", state_reason: f.fixed_at ? "completed" : "not_planned" });
    await db()`update findings set issue_closed_at = now() where id = ${f.id}`;
  }
  // The rest follow on the next days, worst first, so the first scan does not bury the repository.
  const fresh = (await listFindings()).filter((f) => f.issue === null && (f.severity === "critical" || f.severity === "high")).slice(0, 20);
  for (const f of fresh) {
    const { number } = await call("/issues", "POST", { title: `[${f.severity}] ${f.software}: ${f.title}`.slice(0, 250), body: issueBody(f) });
    await db()`update findings set issue_number = ${number}, issue_closed_at = null where id = ${f.id}`;
  }
  return `${fresh.length} opened, ${closing.length} closed`;
}

const row = (f: FindingRow) => `- ${f.severity.toUpperCase()}  ${f.software}: ${f.title}\n  ${f.fix}`;
const mail = (subject: string, text: string) => sendMail({ subject, text: `${text}\n\n${SITE.url}/admin/security`, replyTo: CONTACT.email, to: process.env.MONITOR_ALERT_TO });

async function sendAlert(): Promise<string> {
  const fresh = (await db()`select f.*, s.name as software from findings f join software s on s.id = f.software_id
    where s.active and f.alerted_at is null and f.fixed_at is null and f.dismissed_at is null and f.severity in ('critical','high')
    order by array_position(${ORDER}::text[], f.severity), f.id`).map(toRow);
  if (!fresh.length) return "nothing new";
  const more = fresh.length > 25 ? `\n\nand ${fresh.length - 25} more on the dashboard.` : "";
  const critical = fresh.filter((f) => f.severity === "critical").length;
  const sent = await mail(`Security: ${fresh.length} new, ${critical} critical`, `Found in the latest scan.\n\n${fresh.slice(0, 25).map(row).join("\n")}${more}`);
  if (!sent) return "not sent";
  await db()`update findings set alerted_at = now() where id = any(${fresh.map((f) => f.id)}::bigint[])`;
  return "sent";
}

async function sendSummary(): Promise<string> {
  const [last] = await db()`select max(sent_at) as at from security_summaries`;
  if (!weeklyDue(last.at, new Date())) return "not due";
  const [open, coverage, [{ fixed }]] = await Promise.all([listFindings(), listCoverage(), db()`select count(*)::int as fixed from findings where fixed_at > now() - interval '7 days'`]);
  const count = (s: Severity) => open.filter((f) => f.severity === s).length;
  const failing = coverage.flatMap((c) => c.checks.filter((k) => k.problem).map((k) => `- ${c.name}, ${k.check}: ${k.problem}`));
  const sent = await mail(
    `Weekly security summary: ${count("critical")} critical, ${count("high")} high`,
    [
      `Open now: ${ORDER.map((s) => `${count(s as Severity)} ${s}`).join(", ")}.`,
      `Fixed in the last 7 days: ${fixed}.`,
      open.length ? `First to fix:\n${open.slice(0, 10).map(row).join("\n")}` : "Nothing is open.",
      failing.length ? `Checks that did not finish:\n${failing.join("\n")}` : "Every check finished.",
    ].join("\n\n"),
  );
  if (!sent) return "not sent";
  await db()`insert into security_summaries default values`;
  return "sent";
}

/** Each part runs even if another fails. The reply is for the workflow, whose log is public: states only. */
export async function finishScan() {
  const safely = async (name: string, work: () => Promise<unknown>) => {
    try {
      return (await work()) ?? "done";
    } catch (error) {
      console.error(`[security] ${name}: ${error instanceof Error ? error.message : "failed"}`);
      return "failed";
    }
  };
  await safely("supabase", checkSupabase);
  const issues = await safely("issues", syncIssues);
  const alert = await safely("alert", sendAlert);
  const updates = await safely("updates", sendUpdates);
  const summary = await safely("summary", sendSummary);
  await db()`delete from findings where fixed_at < now() - interval '180 days'`;
  return { issues, alert, updates, summary };
}
