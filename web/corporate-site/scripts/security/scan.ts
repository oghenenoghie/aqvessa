/**
 * Scans every tracked system and sends the results to the dashboard. Run by .github/workflows/security.yml.
 *
 * This repository is public, and so are its workflow logs. Print counts only: never a name, an address, a path or a tool's own output.
 * Nothing from a scanned repository is installed, built or run.
 */
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connect } from "node:tls";
import type { CheckResult, Finding, Target } from "../../src/lib/monitor/findings.ts";
import { codeFrom, looksLikeEnv, looksLikeGitHead, packagesFrom, secretsFrom, siteFrom } from "./normalise.ts";

const HOSTS = ["www.aqvessa.org", "aqvessa.org"];
const AGENT = { "User-Agent": "Aqvessa-Monitor/1.0 (+https://aqvessa.org)" };

/** Runs a program with nothing inherited that it does not need. Resolves with its exit code; its output is kept from the log. */
function run(program: string, args: string[], { cwd, env = {}, minutes = 5 }: { cwd?: string; env?: Record<string, string>; minutes?: number } = {}): Promise<number> {
  return new Promise((resolve) => {
    execFile(program, args, { cwd, timeout: minutes * 60_000, maxBuffer: 256 * 1024 * 1024, env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env } as unknown as NodeJS.ProcessEnv }, (error) =>
      resolve(!error ? 0 : typeof error.code === "number" ? error.code : -1),
    );
  });
}

async function attempt(check: CheckResult["check"], work: () => Promise<Finding[] | string>): Promise<CheckResult> {
  try {
    const outcome = await work();
    return typeof outcome === "string" ? { check, findings: [], problem: outcome } : { check, findings: outcome, problem: null };
  } catch {
    return { check, findings: [], problem: "The check stopped before it finished" };
  }
}

const json = async (file: string) => JSON.parse(await readFile(file, "utf8"));

export async function scanCode(root: string, out: string): Promise<CheckResult[]> {
  return [
    await attempt("packages", async () => {
      const file = join(out, "packages.json");
      const code = await run("osv-scanner", ["scan", "source", "--recursive", "--format", "json", "--output-file", file, root]);
      // 0 is clean, 1 is vulnerabilities found and 128 is no package files.
      if (code === 128) return "No lock file or list of packages was found";
      if (code !== 0 && code !== 1) return "The package scanner failed";
      return packagesFrom(await json(file), root);
    }),
    await attempt("secrets", async () => {
      const file = join(out, "secrets.json");
      // --redact=100 keeps the secret out of the report as well as out of the output.
      const code = await run("gitleaks", ["git", "--redact=100", "--no-banner", "--exit-code", "0", "--report-format", "json", "--report-path", file, root], { minutes: 10 });
      if (code !== 0) return "The secret scanner failed";
      return secretsFrom(await json(file));
    }),
    await attempt("code", async () => {
      const file = join(out, "code.json");
      const code = await run("semgrep", ["scan", "--config", "p/default", "--metrics", "off", "--severity", "ERROR", "--severity", "WARNING", "--exclude", "*test*", "--exclude", ".claude", "--json", "--output", file, "--quiet", root], { minutes: 15 });
      if (code !== 0 && code !== 1) return "The code scanner failed";
      return codeFrom(await json(file), root);
    }),
  ];
}

async function scanRepository(repo: string): Promise<CheckResult[]> {
  const work = await mkdtemp(join(tmpdir(), "scan-"));
  try {
    const root = join(work, "source");
    const token = process.env.SCAN_GITHUB_TOKEN;
    // Passed through the environment so that the key is never on a command line. No global settings, hooks or large files are used.
    const env: Record<string, string> = { GIT_TERMINAL_PROMPT: "0", GIT_LFS_SKIP_SMUDGE: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
    if (token) Object.assign(env, { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader", GIT_CONFIG_VALUE_0: `Authorization: Basic ${Buffer.from(`x-access-token:${token}`).toString("base64")}` });
    if ((await run("git", ["clone", "--quiet", `https://github.com/${repo}.git`, root], { env, minutes: 10 })) !== 0) {
      return (["packages", "secrets", "code"] as const).map((check) => ({ check, findings: [], problem: "The repository could not be read. Check its name and the scan key" }));
    }
    return await scanCode(root, work);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

const get = (url: string, init: RequestInit = {}) => fetch(url, { ...init, headers: AGENT, signal: AbortSignal.timeout(12_000) });

const certificateDays = (host: string) =>
  new Promise<number | null>((resolve) => {
    // The certificate is only read here, so an expired one must still connect. No request is sent on this connection.
    const socket = connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 12_000 }, () => {
      const until = Date.parse(socket.getPeerCertificate().valid_to);
      socket.destroy();
      resolve(Number.isNaN(until) ? null : Math.floor((until - Date.now()) / 86_400_000));
    });
    socket.on("error", () => resolve(null)).on("timeout", () => { socket.destroy(); resolve(null); });
  });

/** Reads at most 4 KB: enough to recognise a file, and no more of it than that. */
async function start(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  const { value } = (await reader?.read()) ?? {};
  await reader?.cancel();
  return new TextDecoder().decode(value?.slice(0, 4096));
}

export async function scanSite(address: string): Promise<CheckResult> {
  return attempt("site", async () => {
    const res = await get(address).catch(() => null);
    if (!res) return "The site did not answer";
    await res.body?.cancel();
    const { origin, hostname } = new URL(res.url);
    if (hostname === "vercel.com") return "The site is hidden behind Vercel sign-in";
    if (!res.ok) return `The site answered with ${res.status}`;
    const plain = await get(`http://${hostname}/`, { redirect: "manual" }).catch(() => null);
    await plain?.body?.cancel();
    const exposed: string[] = [];
    for (const [path, matches] of [["/.env", looksLikeEnv], ["/.env.local", looksLikeEnv], ["/.git/HEAD", looksLikeGitHead]] as const) {
      const file = await get(origin + path, { redirect: "manual" }).catch(() => null);
      if (file?.status === 200 && matches(await start(file))) exposed.push(path);
      else await file?.body?.cancel().catch(() => {});
    }
    return siteFrom({
      headers: Object.fromEntries(res.headers),
      upgradesHttp: plain ? plain.status >= 300 && plain.status < 400 && (plain.headers.get("location") ?? "").startsWith("https://") : null,
      certificateDays: await certificateDays(hostname),
      exposed,
    }, origin);
  });
}

/** GitHub signs a new token for each call: one lasts minutes, and a full scan takes longer. */
async function dashboard(method: "GET" | "POST" | "PUT", body?: unknown): Promise<any> {
  const signed = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=aqvessa-monitor`, { headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  const { value } = (await signed.json()) as { value: string };
  let status = 0;
  // A redirect between the two addresses would drop the token, so each is called directly.
  for (const host of HOSTS) {
    const res = await fetch(`https://${host}/api/monitor/scan`, { method, redirect: "manual", headers: { Authorization: `Bearer ${value}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(120_000) });
    if (res.ok) return res.json();
    status = res.status;
  }
  throw new Error(`The dashboard answered with ${status}`);
}

async function main() {
  const { targets, note } = (await dashboard("GET")) as { targets: Target[]; note?: string };
  if (note) return console.log(note);
  let sent = 0;
  let incomplete = 0;
  for (const t of targets) {
    const results = [...(t.repo ? await scanRepository(t.repo) : []), ...(t.url ? [await scanSite(t.url)] : [])];
    if (!results.length) continue;
    incomplete += results.filter((r) => r.problem).length;
    await dashboard("POST", { softwareId: t.id, results }).then(() => (sent += 1), () => {});
  }
  await dashboard("PUT");
  console.log(`Scanned ${sent} of ${targets.length} systems. ${incomplete} checks could not finish.`);
  if (sent < targets.filter((t) => t.repo || t.url).length) process.exitCode = 1;
}

/** On a pull request there is no dashboard access. This proves the tools and their report formats still work, on this repository and this website alone. */
async function selfTest() {
  const out = await mkdtemp(join(tmpdir(), "self-"));
  const results = [...(await scanCode(process.argv[3], out)), await scanSite(`https://${HOSTS[0]}/`)];
  for (const r of results) console.log(`${r.check}: ${r.problem ?? `${r.findings.length} findings`}`);
  if (results.some((r) => r.problem)) process.exitCode = 1;
}

if (import.meta.main) {
  try {
    await (process.argv[2] === "--self-test" ? selfTest() : main());
  } catch (error) {
    console.log(error instanceof Error && error.message.startsWith("The dashboard answered") ? error.message : "The scan stopped before it finished");
    process.exitCode = 1;
  }
}
