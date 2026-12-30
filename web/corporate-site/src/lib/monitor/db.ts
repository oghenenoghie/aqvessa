import postgres from "postgres";
import { SCHEMA } from "@/lib/monitor/schema";

type Sql = ReturnType<typeof postgres>;
let client: Sql | undefined;

export const databaseConfigured = () => Boolean(process.env.MONITOR_DATABASE_URL);

/** One small pool per server instance. `prepare: false` keeps it working behind Neon's pooler. */
export function db(): Sql {
  const url = process.env.MONITOR_DATABASE_URL;
  if (!url) throw new Error("MONITOR_DATABASE_URL is not set");
  client ??= postgres(url, { max: 4, idle_timeout: 20, connect_timeout: 10, prepare: false, onnotice: () => {} });
  return client;
}

export async function applySchema() {
  await db().unsafe(SCHEMA);
}

export async function schemaReady(): Promise<boolean> {
  const [row] = await db()`select to_regclass('admins') is not null and to_regclass('usage_daily') is not null
    and to_regclass('download_settings') is not null as ready`;
  return row.ready;
}

/** Security was added later, so a database set up earlier may not have its tables yet. */
export async function securityReady(): Promise<boolean> {
  const [row] = await db()`select to_regclass('findings') is not null and to_regclass('scan_targets') is not null
    and to_regclass('security_summaries') is not null and to_regclass('package_updates') is not null as ready`;
  return row.ready;
}
