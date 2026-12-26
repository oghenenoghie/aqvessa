import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { newToken, sha256 } from "@/lib/monitor/crypto";
import { databaseConfigured, db } from "@/lib/monitor/db";

const COOKIE = "__Host-aqvessa-admin";
const HOURS = 12;

export async function startSession(adminId: string) {
  const token = newToken();
  const expires = new Date(Date.now() + HOURS * 3_600_000);
  await db()`insert into sessions (token_hash, admin_id, expires_at) values (${sha256(token)}, ${adminId}, ${expires})`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", expires });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db()`delete from sessions where token_hash = ${sha256(token)}`;
  jar.set(COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
}

const currentAdmin = cache(async (): Promise<{ email: string } | null> => {
  if (!databaseConfigured()) return null;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db()<{ email: string }[]>`
    select a.email from sessions s join admins a on a.id = s.admin_id
    where s.token_hash = ${sha256(token)} and s.expires_at > now()`;
  return row ?? null;
});

/** Call first in every private page and every server action: a layout check alone does not protect either. */
export async function requireAdmin() {
  // Never prerender: without this, a build that has no database would freeze each page as a redirect.
  await connection();
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** Failed attempts are kept in the database, so the limit holds across server instances. */
async function source() {
  const h = await headers();
  return sha256(`monitor:${h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"}`);
}

export async function tooManyFailures(): Promise<boolean> {
  const [row] = await db()<{ mine: number; all: number }[]>`
    select count(*) filter (where source_hash = ${await source()})::int as mine, count(*)::int as all
    from sign_in_failures where at > now() - interval '15 minutes'`;
  return row.mine >= 5 || row.all >= 100;
}

export async function recordFailure() {
  await db()`insert into sign_in_failures (source_hash) values (${await source()})`;
}
