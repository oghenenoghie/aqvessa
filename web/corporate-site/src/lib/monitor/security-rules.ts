import type { Finding, Severity } from "@/lib/monitor/findings";

/** The rules behind the security screens and mails that need no database. */

const LEVELS: Record<string, Severity> = { ERROR: "high", WARN: "medium", INFO: "low" };

export function supabaseFindings(advice: any, project: string): Finding[] {
  return (advice?.lints ?? []).map((l: any) => ({
    fingerprint: String(l.cache_key ?? `${l.name}:${l.detail}`),
    severity: LEVELS[l.level] ?? "low",
    title: String(l.title ?? l.name),
    detail: String(l.detail ?? l.description ?? ""),
    location: `Supabase project ${project}`,
    fix: l.remediation ? `See ${l.remediation}` : "Open the project's security advice in Supabase.",
  }));
}

/** Sent with the first scan on or after Monday, Lagos time (UTC+1, with no summer time). */
export function weeklyDue(last: Date | null, now: Date): boolean {
  if (!last) return true;
  const monday = new Date(now.getTime() + 3_600_000);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  monday.setUTCHours(0, 0, 0, 0);
  return last.getTime() < monday.getTime() - 3_600_000;
}

/** Text from a scanned repository is shown as code, so it cannot mention people or add links to an issue. */
const quote = (value: string) => `\`${value.replaceAll("`", "'")}\``;

export const issueBody = (f: { software: string; check: string; severity: string; location: string; detail: string; fix: string }) =>
  [`**System:** ${quote(f.software)}`, `**Severity:** ${f.severity}`, `**Where:** ${quote(f.location)}`, `**What:** ${quote(f.detail)}`, `**Fix:** ${quote(f.fix)}`, "This closes by itself when a scan no longer finds the problem."].join("\n\n");
