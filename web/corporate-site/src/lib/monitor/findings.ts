/** The shape of a scan report. The Python scanner (security/scanner/contract.py) sends it; a test there keeps the two equal. */

export const CHECKS = ["packages", "secrets", "code", "site", "database"] as const;
export type CheckName = (typeof CHECKS)[number];
export const SEVERITIES = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

/** `fingerprint` stays the same between scans for as long as the problem is the same one. */
export type Finding = { fingerprint: string; severity: Severity; title: string; detail: string; location: string; fix: string };
/** A check that failed carries a problem and no findings, so nothing is marked fixed on the strength of it. */
export type CheckResult = { check: CheckName; findings: Finding[]; problem: string | null };
export const CHANGES = ["major", "minor", "patch"] as const;
export type Change = (typeof CHANGES)[number];
export type PackageUpdate = { location: string; ecosystem: string; name: string; current: string; latest: string; change: Change };
export type UpdateResult = { updates: PackageUpdate[]; problem: string | null };
export type Target = { id: string; url: string | null; repo: string | null };

export const worst = (list: readonly Severity[]): Severity => SEVERITIES.find((s) => list.includes(s)) ?? "low";

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "");

/** Reads what the scanner sent. Anything out of shape makes the whole report invalid. */
export function readReport(body: any): { softwareId: string; results: CheckResult[]; updates: UpdateResult | null } | null {
  if (!/^\d{1,18}$/.test(String(body?.softwareId)) || !Array.isArray(body.results) || body.results.length > CHECKS.length) return null;
  const results: CheckResult[] = [];
  for (const r of body.results) {
    if (!CHECKS.includes(r?.check) || results.some((x) => x.check === r.check) || !Array.isArray(r.findings) || r.findings.length > 1000) return null;
    const problem = r.problem ? line(r.problem, 200) : null;
    const findings = new Map<string, Finding>();
    if (!problem) for (const f of r.findings) {
      const fingerprint = line(f?.fingerprint, 300);
      const title = line(f?.title, 200);
      if (!fingerprint || !title || !SEVERITIES.includes(f.severity)) return null;
      findings.set(fingerprint, { fingerprint, title, severity: f.severity, detail: line(f.detail, 600), location: line(f.location, 300), fix: line(f.fix, 300) });
    }
    results.push({ check: r.check, problem, findings: [...findings.values()] });
  }
  if (!body.updates) return { softwareId: String(body.softwareId), results, updates: null };
  const problem = body.updates.problem ? line(body.updates.problem, 200) : null;
  const updates = new Map<string, PackageUpdate>();
  if (!Array.isArray(body.updates.updates) || body.updates.updates.length > 2000) return null;
  if (!problem) for (const u of body.updates.updates) {
    const update = { location: line(u?.location, 300), ecosystem: line(u?.ecosystem, 30), name: line(u?.name, 200), current: line(u?.current, 60), latest: line(u?.latest, 60), change: u?.change };
    if (!update.name || !update.current || !update.latest || !CHANGES.includes(update.change)) return null;
    updates.set(`${update.location}:${update.ecosystem}:${update.name}`, update);
  }
  return { softwareId: String(body.softwareId), results, updates: { problem, updates: [...updates.values()] } };
}
