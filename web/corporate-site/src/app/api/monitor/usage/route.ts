import { bearer, sha256 } from "@/lib/monitor/crypto";
import { databaseConfigured, db, schemaReady } from "@/lib/monitor/db";
import { isDay } from "@/lib/monitor/metrics";

const count = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 1_000_000_000;

/** A product reports one day's totals with its own key. Totals only: never send names, emails or user IDs. */
export async function POST(request: Request) {
  const key = bearer(request);
  if (!databaseConfigured() || !key || key.length > 100 || !(await schemaReady())) return Response.json({ error: "Unknown key" }, { status: 401 });
  const [software] = await db()`select id from software where usage_key_hash = ${sha256(key)}`;
  if (!software) return Response.json({ error: "Unknown key" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || !isDay(body.day) || !count(body.activeUsers) || !count(body.signUps)) {
    return Response.json({ error: "Send day as YYYY-MM-DD, and activeUsers and signUps as whole numbers" }, { status: 400 });
  }
  await db()`insert into usage_daily (software_id, day, active_users, sign_ups) values (${software.id}, ${body.day}, ${body.activeUsers}, ${body.signUps})
    on conflict (software_id, day) do update set active_users = excluded.active_users, sign_ups = excluded.sign_ups`;
  return Response.json({ saved: true });
}
