import { sendMail } from "@/lib/mailer";
import { db } from "@/lib/monitor/db";
import type { Change, UpdateResult } from "@/lib/monitor/findings";
import { CONTACT, SITE } from "@/lib/site";

/** Replaces one system's list. A package that is up to date again leaves it, and a failed check changes nothing. */
export async function saveUpdates(softwareId: string, { updates, problem }: UpdateResult) {
  await db().begin(async (sql) => {
    await sql`insert into scan_targets (software_id, check_name, succeeded_at, problem) values (${softwareId}, 'updates', ${problem ? null : new Date()}, ${problem})
      on conflict (software_id, check_name) do update set attempted_at = now(), succeeded_at = coalesce(excluded.succeeded_at, scan_targets.succeeded_at), problem = excluded.problem`;
    if (problem) return;
    const kept = updates.map((u) => `${u.location}|${u.ecosystem}|${u.name}`);
    await sql`delete from package_updates where software_id = ${softwareId} and not (location || '|' || ecosystem || '|' || name = any(${kept}::text[]))`;
    for (const u of updates) {
      await sql`insert into package_updates (software_id, location, ecosystem, name, current, latest, change)
        values (${softwareId}, ${u.location}, ${u.ecosystem}, ${u.name}, ${u.current}, ${u.latest}, ${u.change})
        on conflict (software_id, location, ecosystem, name) do update set current = excluded.current, change = excluded.change,
          found_at = case when package_updates.latest = excluded.latest then package_updates.found_at else now() end, latest = excluded.latest`;
    }
  });
}

export type UpdateGroup = {
  ecosystem: string; name: string; latest: string; change: Change; foundAt: Date; fixesHole: boolean;
  uses: { softwareId: string; software: string; location: string; current: string }[];
};

const RANK: Change[] = ["patch", "minor", "major"];

/** One entry for each package, with every system that is behind. Packages with a known critical or high hole come first. */
export async function listUpdates(): Promise<UpdateGroup[]> {
  const rows = await db()`
    select u.*, s.name as software, exists (
      select 1 from findings f where f.software_id = u.software_id and f.check_name = 'packages' and f.severity in ('critical','high')
        and f.fixed_at is null and f.dismissed_at is null and f.fingerprint like '%:' || u.ecosystem || ':' || u.name || ':' || u.current) as hole
    from package_updates u join software s on s.id = u.software_id where s.active order by lower(u.name), lower(s.name), u.location`;
  const groups = new Map<string, UpdateGroup>();
  for (const r of rows) {
    const key = `${r.ecosystem}:${r.name}`;
    const g: UpdateGroup = groups.get(key) ?? { ecosystem: r.ecosystem, name: r.name, latest: r.latest, change: r.change, foundAt: r.found_at, fixesHole: false, uses: [] };
    if (RANK.indexOf(r.change) > RANK.indexOf(g.change)) g.change = r.change;
    if (r.found_at > g.foundAt) Object.assign(g, { foundAt: r.found_at, latest: r.latest });
    g.fixesHole ||= r.hole;
    g.uses.push({ softwareId: r.software_id, software: r.software, location: r.location, current: r.current });
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => Number(b.fixesHole) - Number(a.fixesHole) || b.uses.length - a.uses.length);
}

/** Mails each new version once, all in one message. */
export async function sendUpdates(): Promise<string> {
  const rows = await db()`select u.name, u.latest, string_agg(distinct s.name || ' (' || u.current || ')', ', ') as systems
    from package_updates u join software s on s.id = u.software_id where s.active and u.notified_version is distinct from u.latest
    group by u.ecosystem, u.name, u.latest order by count(*) desc, lower(u.name)`;
  if (!rows.length) return "nothing new";
  const sent = await sendMail({
    subject: `Package updates: ${rows.length} new`,
    text: `${rows.slice(0, 60).map((r) => `- ${r.name} ${r.latest}\n  ${r.systems}`).join("\n")}${rows.length > 60 ? `\n\nand ${rows.length - 60} more on the dashboard.` : ""}\n\n${SITE.url}/admin/updates`,
    replyTo: CONTACT.email,
    to: process.env.MONITOR_ALERT_TO,
  });
  if (!sent) return "not sent";
  await db()`update package_updates set notified_version = latest`;
  return "sent";
}
