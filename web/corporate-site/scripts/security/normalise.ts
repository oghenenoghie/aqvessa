import { worst, type Change, type Finding, type Severity } from "../../src/lib/monitor/findings.ts";

/** Turns each tool's report into findings. Pure, so it is tested without the tools. */

const fromScore = (score: number): Severity => (score >= 9 ? "critical" : score >= 7 ? "high" : score >= 4 ? "medium" : "low");
const WORDS: Record<string, Severity> = { CRITICAL: "critical", HIGH: "high", MODERATE: "medium", MEDIUM: "medium", LOW: "low" };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const numbers = (version: string) => version.split(/[^0-9]+/).filter(Boolean).map(Number);
export function compareVersions(a: string, b: string): number {
  const [x, y] = [numbers(a), numbers(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** The lowest release that fixes one advisory for the installed version, or null when none is listed. */
function fixedIn(vulnerability: any, name: string, installed: string): string | null {
  const fixes: string[] = (vulnerability.affected ?? [])
    .filter((a: any) => a.package?.name?.toLowerCase() === name.toLowerCase())
    .flatMap((a: any) => a.ranges ?? [])
    .filter((r: any) => r.type !== "GIT")
    .flatMap((r: any) => r.events ?? [])
    .flatMap((e: any) => e.fixed ?? [])
    .filter((v: string) => compareVersions(v, installed) > 0)
    .sort(compareVersions);
  return fixes[0] ?? null;
}

/** One finding for each package in each lock file, however many advisories it has: one update fixes them all. */
export function packagesFrom(report: any, root: string): Finding[] {
  const findings: Finding[] = [];
  for (const result of report?.results ?? []) {
    const path: string = String(result.source?.path ?? "").replace(`${root}/`, "");
    for (const { package: pkg, vulnerabilities = [], groups = [] } of result.packages ?? []) {
      if (!vulnerabilities.length) continue;
      const severities = vulnerabilities.map((v: any): Severity => WORDS[String(v.database_specific?.severity).toUpperCase()] ?? "low");
      const scored = groups.map((g: any) => Number(g.max_severity)).filter((n: number) => n > 0).map(fromScore);
      const severity = worst([...severities, ...scored]);
      const fixes = vulnerabilities.map((v: any) => fixedIn(v, pkg.name, pkg.version));
      const target = fixes.every(Boolean) ? fixes.sort(compareVersions).at(-1) : null;
      const rank = (v: any) => ["CRITICAL", "HIGH", "MODERATE"].indexOf(String(v.database_specific?.severity).toUpperCase());
      const sample = vulnerabilities.toSorted((a: any, b: any) => (rank(a) + 9) % 9 - (rank(b) + 9) % 9).slice(0, 3).map((v: any) => v.summary || v.id);
      const count = groups.length || vulnerabilities.length;
      findings.push({
        fingerprint: `${path}:${pkg.ecosystem}:${pkg.name}:${pkg.version}`,
        severity,
        title: `${pkg.name} ${pkg.version}: ${plural(count, "known vulnerability", "known vulnerabilities")}`,
        detail: sample.join(" | "),
        location: path,
        fix: target ? `Update ${pkg.name} to ${target} or later.` : `No release fixes every advisory yet. Check ${pkg.name} for a replacement or a workaround.`,
      });
    }
  }
  return findings;
}

/** The secret itself is never read into a finding, not even in part. */
export function secretsFrom(report: any[]): Finding[] {
  return (report ?? []).map((hit) => {
    const sample = /(^|\/)(tests?|__tests__|fixtures?|mocks?|examples?|docs?)\/|\.example$|\.md$|(mock|fixture|test)[^/]*$/i.test(hit.File);
    const named = hit.RuleID !== "generic-api-key";
    // With --redact the match keeps the name beside the value, such as api_secret="REDACTED".
    const telling = /secret|passw|private/i.test(String(hit.Match ?? ""));
    return {
      fingerprint: `${hit.RuleID}:${hit.File}:${hit.Commit}:${hit.StartLine}`,
      severity: sample ? "low" : named ? "critical" : telling ? "high" : "medium",
      title: `Possible secret: ${String(hit.RuleID).replaceAll("-", " ")}`,
      detail: `Added in commit ${String(hit.Commit).slice(0, 8)} on ${String(hit.Date).slice(0, 10)}. Deleting the line does not remove it from the history.`,
      location: `${hit.File}:${hit.StartLine}`,
      fix: sample ? "Confirm it is a sample value, then dismiss this." : "Revoke the key where it was issued and create a new one. If it is a sample value, dismiss this.",
    } satisfies Finding;
  });
}

/** Static analysis guesses. In the first scan most hits were harmless, so none is ranked above medium and none raises an alert. */
export function codeFrom(report: any, root: string): Finding[] {
  const groups = new Map<string, any[]>();
  for (const hit of report?.results ?? []) {
    const path = String(hit.path).replace(`${root}/`, "");
    const key = `${hit.check_id}:${path}`;
    groups.set(key, [...(groups.get(key) ?? []), { ...hit, path }]);
  }
  return [...groups].map(([key, hits]) => ({
    fingerprint: key,
    severity: hits[0].extra?.severity === "ERROR" ? "medium" : "low",
    title: String(hits[0].check_id).split(".").at(-1)!.replaceAll("-", " "),
    detail: String(hits[0].extra?.message ?? ""),
    location: `${hits[0].path}:${hits.slice(0, 8).map((h) => h.start.line).join(", ")}${hits.length > 8 ? " and more" : ""}`,
    fix: "Read the line. Fix it if a visitor can control the value, or dismiss this with the reason.",
  }));
}

export type SiteFacts = {
  headers: Record<string, string>;
  /** Whether http:// sends visitors to https://. Null when nothing answered. */
  upgradesHttp: boolean | null;
  certificateDays: number | null;
  exposed: string[];
};

export function siteFrom({ headers, upgradesHttp, certificateDays, exposed }: SiteFacts, location: string): Finding[] {
  const findings: Finding[] = [];
  const add = (fingerprint: string, severity: Severity, title: string, detail: string, fix: string) => findings.push({ fingerprint, severity, title, detail, location, fix });
  for (const path of exposed) add(`exposed:${path}`, "critical", `${path} can be read by anyone`, "The file answered a request from outside.", "Block it at once, then replace every key it held.");
  if (upgradesHttp === false) add("http", "high", "Plain http is not sent to https", "A visitor on http can be read or changed on the way.", "Redirect every http address to https.");
  if (certificateDays !== null && certificateDays < 14) add("certificate", certificateDays < 3 ? "critical" : "high", certificateDays < 0 ? "The certificate has expired" : `The certificate expires in ${plural(certificateDays, "day")}`, "Browsers refuse a site whose certificate has expired.", "Renew it, or find out why automatic renewal stopped.");
  const csp = headers["content-security-policy"] ?? "";
  if (!headers["strict-transport-security"]) add("hsts", "medium", "No Strict-Transport-Security header", "Browsers may try http first.", "Send Strict-Transport-Security: max-age=63072000.");
  if (!csp) add("csp", "medium", "No Content-Security-Policy header", "Injected scripts are not limited.", "Send a policy that allows only the sources the site uses.");
  if (!headers["x-frame-options"] && !/frame-ancestors/i.test(csp)) add("framing", "medium", "Other sites can put this one in a frame", "Visitors can be tricked into clicking hidden buttons.", "Send X-Frame-Options: DENY, or frame-ancestors in the policy.");
  if ((headers["x-content-type-options"] ?? "").toLowerCase() !== "nosniff") add("nosniff", "low", "No X-Content-Type-Options header", "Browsers may guess a file's type.", "Send X-Content-Type-Options: nosniff.");
  if (!headers["referrer-policy"]) add("referrer", "low", "No Referrer-Policy header", "Full addresses may be passed to other sites.", "Send Referrer-Policy: strict-origin-when-cross-origin.");
  // The headers a visitor sees in the browser's developer tools that name the software behind the site.
  for (const name of ["x-powered-by", "x-aspnet-version", "x-aspnetmvc-version", "x-generator"]) {
    if (headers[name]) add(`reveals:${name}`, "low", `${name} reveals the software: ${headers[name].slice(0, 60)}`, "It tells an attacker which weaknesses to try.", name === "x-powered-by" ? "Remove it. In Next.js set poweredByHeader: false. In Express call app.disable(\"x-powered-by\"). In PHP set expose_php = Off." : `Stop sending ${name}.`);
  }
  if (/\d/.test(headers.server ?? "")) add("reveals:server", "low", `server reveals a version: ${headers.server.slice(0, 60)}`, "It tells an attacker which weaknesses to try.", "Turn off the version in the web server's settings.");
  return findings;
}

/** A page that answers every address with 200 must not count as an exposed file, so the content has to match. */
export const looksLikeEnv = (body: string) => !/<[a-z!]/i.test(body) && /^\s*(export\s+)?[A-Z][A-Z0-9_]{2,}\s*=/m.test(body);
export const looksLikeGitHead = (body: string) => /^(ref: refs\/|[0-9a-f]{40}\s*$)/.test(body);

export type Installed = { location: string; ecosystem: "npm" | "PyPI" | "Pub"; name: string; current: string };

const plain = (name: string) => name.toLowerCase().replace(/[-_.]+/g, "-");
/** The lowest version a range allows. Used only where no lock file says what is installed. */
const floor = (range: string) => range.match(/^[\^~>=\s]*(\d+(?:\.\d+)*)/)?.[1] ?? null;

/**
 * The packages a project asks for by name, with the version its lock file holds. What those packages bring along is left out:
 * it moves when they are updated, and known holes in it are already reported by the packages check.
 */
export function installedFrom(manifests: readonly { path: string; text: string }[], report: any, root: string): Installed[] {
  const locked = new Map<string, string>();
  for (const result of report?.results ?? []) {
    const lock = String(result.source?.path ?? "").replace(`${root}/`, "");
    const folder = lock.includes("/") ? lock.slice(0, lock.lastIndexOf("/")) : "";
    for (const { package: p } of result.packages ?? []) {
      const key = `${folder}|${p.ecosystem}|${plain(p.name)}`;
      // A lock file can hold several copies. The newest is nearly always the project's own.
      if (!locked.has(key) || compareVersions(p.version, locked.get(key)!) > 0) locked.set(key, p.version);
    }
  }
  /** A workspace keeps one lock file at the top, so parent folders are tried as well. */
  const version = (path: string, ecosystem: string, name: string) => {
    const parts = path.split("/").slice(0, -1);
    for (let n = parts.length; n >= 0; n -= 1) {
      const found = locked.get(`${parts.slice(0, n).join("/")}|${ecosystem}|${plain(name)}`);
      if (found) return found;
    }
    return null;
  };
  const list: Installed[] = [];
  const add = (path: string, ecosystem: Installed["ecosystem"], name: string, range: string) => {
    const current = version(path, ecosystem, name) ?? floor(range);
    if (current) list.push({ location: path, ecosystem, name, current });
  };
  for (const { path, text } of manifests) {
    if (path.endsWith("package.json")) {
      try {
        const body = JSON.parse(text);
        for (const [name, range] of Object.entries({ ...body.devDependencies, ...body.dependencies })) if (/^[\^~>=\d]/.test(String(range))) add(path, "npm", name, String(range));
      } catch {
        // Not a project file that npm could read either.
      }
    } else if (path.endsWith("pyproject.toml")) {
      const lists = [...text.matchAll(/^(?:dependencies|dev|test|[\w-]+)\s*=\s*\[([^=]*?(?:[<>=!~]=?[^=]*?)*?)^\]/gms)].map((m) => m[1]);
      for (const m of lists.join("\n").matchAll(/^\s*["']([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*([<>=!~][^"';]*)?[^"']*["']/gm)) add(path, "PyPI", m[1], m[2] ?? "");
    } else if (/requirements[^/]*\.txt$/.test(path)) {
      for (const m of text.matchAll(/^([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*([<>=!~][^;#\s]*)?/gm)) add(path, "PyPI", m[1], m[2] ?? "");
    } else if (path.endsWith("pubspec.yaml")) {
      for (const block of text.matchAll(/^(?:dev_)?dependencies:\n((?:[ \t]+.*\n?|\n|#.*\n)*)/gm)) for (const m of block[1].matchAll(/^ {2}([a-z]\w*): *["']?(\^?\d[^"'\s]*)/gm)) add(path, "Pub", m[1], m[2]);
    }
  }
  return list;
}

/** How far the newest version is from the installed one, or null when there is nothing newer. */
export function changeBetween(current: string, latest: string): Change | null {
  if (compareVersions(latest, current) <= 0) return null;
  const [a, b] = [numbers(current), numbers(latest)];
  if ((a[0] ?? 0) !== (b[0] ?? 0)) return "major";
  // Below 1.0 a minor release may break things, as a major one does above it.
  if ((a[1] ?? 0) !== (b[1] ?? 0)) return a[0] === 0 ? "major" : "minor";
  return "patch";
}
