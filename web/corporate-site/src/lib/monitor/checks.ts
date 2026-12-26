import { db } from "@/lib/monitor/db";
import { monitorUrl } from "@/lib/monitor/metrics";

type Outcome = { ok: boolean; status: number | null; ms: number | null; problem: string | null };

async function attempt(url: string): Promise<Outcome> {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: { "User-Agent": "Aqvessa-Monitor/1.0 (+https://aqvessa.org)" },
      signal: AbortSignal.timeout(12_000),
    });
    const ms = Math.round(performance.now() - started);
    await res.body?.cancel();
    // Vercel's own sign-in page answers with 200, which says nothing about the software behind it.
    if (res.redirected && new URL(res.url).hostname === "vercel.com") return { ok: false, status: res.status, ms, problem: "Hidden behind Vercel sign-in" };
    return { ok: res.ok, status: res.status, ms, problem: res.ok ? null : `Answered with ${res.status}` };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, status: null, ms: null, problem: timedOut ? "No answer within 12 seconds" : "Could not connect" };
  }
}

/** Checks every active address, eight at a time. A failure is tried once more before it counts. */
export async function runChecks(): Promise<{ checked: number; down: number }> {
  const sql = db();
  const queue = [...(await sql<{ id: string; url: string }[]>`select id, url from software where active and url is not null order by id`)];
  let checked = 0;
  let down = 0;
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const url = monitorUrl(item.url);
      if (!url) continue;
      let result = await attempt(url);
      if (!result.ok) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        result = await attempt(url);
      }
      await sql`insert into checks (software_id, ok, status_code, response_ms, problem) values (${item.id}, ${result.ok}, ${result.status}, ${result.ms}, ${result.problem})`;
      checked += 1;
      if (!result.ok) down += 1;
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  await sql`delete from checks where at < now() - interval '90 days'`;
  await sql`delete from sessions where expires_at < now()`;
  await sql`delete from sign_in_failures where at < now() - interval '1 day'`;
  return { checked, down };
}
