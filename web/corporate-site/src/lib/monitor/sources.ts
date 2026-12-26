/** Read-only calls to the services that host the software. Each is optional and reports plainly when it is off or failing. */

export type Source<T> = { state: "ok"; data: T } | { state: "off"; needs: string } | { state: "error"; message: string };

async function call(url: string, init: RequestInit = {}, revalidate = 300) {
  const res = await fetch(url, { ...init, next: { revalidate }, signal: AbortSignal.timeout(12_000) });
  if (res.status === 401 || res.status === 403) throw new Error("The key was refused. Create a new one and update the setting.");
  if (!res.ok) throw new Error(`The service answered with ${res.status}.`);
  return res.json();
}

async function source<T>(env: string, load: (key: string) => Promise<T>): Promise<Source<T>> {
  const key = process.env[env];
  if (!key) return { state: "off", needs: env };
  try {
    return { state: "ok", data: await load(key) };
  } catch (error) {
    const message = error instanceof Error && error.name !== "TimeoutError" && /[.]$/.test(error.message) ? error.message : "The service did not answer as expected.";
    console.error(`[monitor] ${env}: ${error instanceof Error ? error.message : "failed"}`);
    return { state: "error", message };
  }
}

const auth = (key: string) => ({ headers: { Authorization: `Bearer ${key}` } });
const time = (value: unknown) => (typeof value === "number" || typeof value === "string" ? new Date(value) : null);

export type VercelProject = { id: string; name: string; state: string | null; at: Date | null; updatedAt: Date | null; url: string | null };

/** The newest production deployment and the public address. An address on the owner's domain wins over vercel.app. */
export function readVercelProject(p: any): VercelProject {
  const live = p.targets?.production;
  const newest = (p.latestDeployments ?? []).filter((d: any) => d.target === "production").sort((a: any, b: any) => b.createdAt - a.createdAt)[0] ?? live;
  const names: string[] = (live?.alias ?? []).filter((a: string) => !/-git-|-projects\.vercel\.app$/.test(a));
  const host = names.find((a) => !a.endsWith(".vercel.app") && a.startsWith("www.")) ?? names.find((a) => !a.endsWith(".vercel.app")) ?? names[0];
  return { id: p.id, name: p.name, state: newest?.readyState ?? null, at: time(newest?.createdAt), updatedAt: time(p.updatedAt), url: host ? `https://${host}/` : null };
}

export const vercelProjects = () =>
  source("MONITOR_VERCEL_TOKEN", async (key) => {
    const projects: VercelProject[] = [];
    let from: string | number | null = null;
    for (let page = 0; page < 5; page += 1) {
      const query = new URLSearchParams({ limit: "100" });
      if (process.env.MONITOR_VERCEL_TEAM) query.set("teamId", process.env.MONITOR_VERCEL_TEAM);
      if (from) query.set("from", String(from));
      const body: any = await call(`https://api.vercel.com/v10/projects?${query}`, auth(key));
      projects.push(...body.projects.map(readVercelProject));
      from = body.pagination?.next ?? null;
      if (!from) break;
    }
    return projects;
  });

export type RailwayService = { project: string; service: string; state: string | null; at: Date | null };

const RAILWAY_QUERY = `query { projects { edges { node { name services { edges { node { name serviceInstances { edges { node { latestDeployment { status createdAt } } } } } } } } } } }`;

export function readRailway(body: any): RailwayService[] {
  const nodes = (list: any): any[] => (list?.edges ?? []).map((edge: any) => edge.node);
  return nodes(body.data?.projects).flatMap((project) =>
    nodes(project.services).map((service) => {
      const latest = nodes(service.serviceInstances).map((i) => i.latestDeployment).filter(Boolean).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
      return { project: project.name, service: service.name, state: latest?.status ?? null, at: time(latest?.createdAt) };
    }),
  );
}

/** Takes one key per Railway account, separated by commas. */
export const railwayServices = () =>
  source("MONITOR_RAILWAY_TOKENS", async (keys) => {
    const lists = await Promise.all(
      keys.split(",").map((k) => k.trim()).filter(Boolean).map(async (key) => {
        const body = await call("https://backboard.railway.com/graphql/v2", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ query: RAILWAY_QUERY }),
        });
        if (body.errors?.length) throw new Error("Railway refused the request. Use an account token, not a project token.");
        return readRailway(body);
      }),
    );
    return lists.flat();
  });

export type NeonDatabase = { id: string; name: string; cuHours: number; since: Date; until: Date; lastActive: Date | null; free: boolean };

export function readNeon(p: any): NeonDatabase {
  // A database made mid-month has been running for less time, so its rate counts from the day it was made.
  const period = new Date(p.consumption_period_start);
  const created = new Date(p.created_at ?? period);
  return {
    id: p.id,
    name: p.name,
    cuHours: (p.compute_time_seconds ?? 0) / 3600,
    since: created > period ? created : period,
    until: new Date(p.consumption_period_end),
    lastActive: time(p.compute_last_active_at),
    free: String(p.owner?.subscription_type ?? "").startsWith("free"),
  };
}

export const neonDatabases = () =>
  source("MONITOR_NEON_KEY", async (key) => {
    const query = new URLSearchParams({ limit: "100" });
    if (process.env.MONITOR_NEON_ORG) query.set("org_id", process.env.MONITOR_NEON_ORG);
    const { projects } = await call(`https://console.neon.tech/api/v2/projects?${query}`, auth(key));
    // The list leaves out compute time, so each project is read once more.
    const full = await Promise.all(projects.map((p: any) => call(`https://console.neon.tech/api/v2/projects/${encodeURIComponent(p.id)}`, auth(key))));
    return full.map(({ project }) => readNeon(project)).sort((a, b) => b.cuHours - a.cuHours);
  });

export type AppError = { id: string; title: string; project: string; count: number; users: number; lastSeen: Date | null; url: string | null };

export const sentryErrors = () =>
  source("MONITOR_SENTRY_TOKEN", async (key) => {
    const base = process.env.MONITOR_SENTRY_URL ?? "https://sentry.io";
    const org = process.env.MONITOR_SENTRY_ORG;
    if (!org) throw new Error("MONITOR_SENTRY_ORG is not set.");
    const issues: any[] = await call(`${base}/api/0/organizations/${encodeURIComponent(org)}/issues/?query=is%3Aunresolved&statsPeriod=14d&limit=25`, auth(key));
    return issues.map((i): AppError => ({
      id: i.id,
      title: i.title,
      project: i.project?.slug ?? "",
      count: Number(i.count),
      users: i.userCount ?? 0,
      lastSeen: time(i.lastSeen),
      url: typeof i.permalink === "string" && i.permalink.startsWith("https://") ? i.permalink : null,
    }));
  });

export type ReleaseDownloads = { repo: string; total: number | null };

/** All-time downloads of installers on a repository's GitHub releases. Checksums, signatures and update files are left out. */
export function countInstallers(releases: any[]): number {
  return releases.flatMap((r) => r.assets ?? []).filter((a: any) => /\.(exe|msi|dmg|pkg|appimage|deb|rpm|apk)$/i.test(a.name)).reduce((sum: number, a: any) => sum + a.download_count, 0);
}

export async function releaseDownloads(repos: readonly string[]): Promise<ReleaseDownloads[]> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (process.env.MONITOR_GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.MONITOR_GITHUB_TOKEN}`;
  return Promise.all(
    repos.map(async (repo) => {
      try {
        return { repo, total: countInstallers(await call(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers }, 3600)) };
      } catch {
        return { repo, total: null };
      }
    }),
  );
}

export const FAILED_STATES = new Set(["ERROR", "FAILED", "CRASHED"]);
