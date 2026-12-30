import { describe, expect, it } from "vitest";
import { codeFrom, compareVersions, looksLikeEnv, looksLikeGitHead, packagesFrom, secretsFrom, siteFrom } from "./normalise.ts";

const advisory = (id: string, severity: string, fixed?: string) => ({
  id, summary: `${id} summary`, database_specific: { severity },
  affected: [{ package: { name: "left" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, ...(fixed ? [{ fixed }] : [])] }] }],
});
const report = (...vulnerabilities: any[]) => ({ results: [{ source: { path: "/tmp/x/web/package-lock.json" }, packages: [{ package: { name: "left", version: "1.9.0", ecosystem: "npm" }, vulnerabilities, groups: vulnerabilities.map(() => ({ max_severity: "" })) }] }] });

describe("packages", () => {
  it("orders versions as numbers", () => expect(["1.10.0", "1.9.0", "1.9.12"].sort(compareVersions)).toEqual(["1.9.0", "1.9.12", "1.10.0"]));
  it("joins every advisory for a package into one finding, with the release that fixes them all", () => {
    const [f, ...rest] = packagesFrom(report(advisory("A", "LOW", "1.9.5"), advisory("B", "CRITICAL", "1.10.0")), "/tmp/x");
    expect(rest).toEqual([]);
    expect(f).toMatchObject({ severity: "critical", location: "web/package-lock.json", fix: "Update left to 1.10.0 or later." });
    expect(f.detail.startsWith("B summary")).toBe(true);
  });
  it("does not promise a fix when one advisory has none", () => expect(packagesFrom(report(advisory("A", "HIGH", "2.0.0"), advisory("B", "LOW")), "/tmp/x")[0].fix).toMatch(/^No release/));
  it("uses the score when no word is given", () => expect(packagesFrom({ results: [{ source: { path: "x" }, packages: [{ package: { name: "left", version: "1" }, vulnerabilities: [{ id: "A" }], groups: [{ max_severity: "9.8" }] }] }] }, "/")[0].severity).toBe("critical"));
});

describe("secrets", () => {
  const hit = { RuleID: "stripe-access-token", File: "src/pay.ts", Commit: "abcdef1234567", StartLine: 4, Date: "2026-12-01T00:00:00Z", Secret: "sk_live_never", Match: "key=sk_live_never" };
  it("never carries the secret", () => expect(JSON.stringify(secretsFrom([hit]))).not.toContain("never"));
  it("ranks a named key above a guess, and a sample below both", () => {
    expect(secretsFrom([hit, { ...hit, RuleID: "generic-api-key" }, { ...hit, File: "tests/pay.ts" }, { ...hit, File: ".env.example" }]).map((f) => f.severity)).toEqual(["critical", "medium", "low", "low"]);
  });
  it("takes an empty report", () => expect(secretsFrom([])).toEqual([]));
});

it("never ranks a code guess above medium", () => {
  const hit = (line: number) => ({ check_id: "a.b.raw-query", path: "/r/x.py", start: { line }, extra: { severity: "ERROR", message: "m" } });
  expect(codeFrom({ results: [hit(1), hit(9)] }, "/r")).toMatchObject([{ severity: "medium", location: "x.py:1, 9", title: "raw query" }]);
});

describe("live sites", () => {
  const good = { "strict-transport-security": "max-age=1", "content-security-policy": "default-src 'self'; frame-ancestors 'none'", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", server: "Vercel" };
  const site = (headers: Record<string, string>, more = {}) => siteFrom({ headers, upgradesHttp: true, certificateDays: 60, exposed: [], ...more }, "https://x.org").map((f) => f.fingerprint);
  it("passes a site that sends every header", () => expect(site(good)).toEqual([]));
  it("reports x-powered-by and a server version", () => expect(site({ ...good, "x-powered-by": "Next.js", server: "nginx/1.18.0" })).toEqual(["reveals:x-powered-by", "reveals:server"]));
  it("reports missing headers, plain http, a late certificate and an open file", () => {
    expect(site({}, { upgradesHttp: false, certificateDays: 5, exposed: ["/.env"] })).toEqual(["exposed:/.env", "http", "certificate", "hsts", "csp", "framing", "nosniff", "referrer"]);
  });
  it("does not guess when http or the certificate could not be read", () => expect(site(good, { upgradesHttp: null, certificateDays: null })).toEqual([]));
  it("tells a real file from a page that answers everything", () => {
    expect(looksLikeEnv("# x\nDATABASE_URL=postgres://a")).toBe(true);
    expect(looksLikeEnv("<!doctype html><script>API_KEY=1</script>")).toBe(false);
    expect(looksLikeGitHead("ref: refs/heads/main\n")).toBe(true);
    expect(looksLikeGitHead("Not found")).toBe(false);
  });
});
