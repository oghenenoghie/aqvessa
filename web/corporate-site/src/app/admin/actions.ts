"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { INSTALLERS } from "@/content/installers";
import { endSession, recordFailure, requireAdmin, startSession, tooManyFailures } from "@/lib/monitor/auth";
import { runChecks } from "@/lib/monitor/checks";
import { hashPassword, newToken, secretMatches, sha256, verifyPassword } from "@/lib/monitor/crypto";
import { KINDS } from "@/lib/monitor/data";
import { applySchema, databaseConfigured, db, schemaReady } from "@/lib/monitor/db";
import { CURRENCIES, githubRepo, isDay, monitorUrl, parseAmount } from "@/lib/monitor/metrics";
import { vercelProjects } from "@/lib/monitor/sources";

export type Result = { ok: boolean; message: string; secret?: string } | null;

const fail = (message: string): Result => ({ ok: false, message });
const done = (message: string, secret?: string): Result => {
  revalidatePath("/admin", "layout");
  return { ok: true, message, secret };
};
const text = (form: FormData, name: string, max = 200) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
};
/** Passwords are taken exactly as typed: never trimmed. */
const secret = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" && value.length <= 200 ? value : "";
};
const oneOf = <T extends string>(value: string, allowed: readonly T[]): T | null => allowed.find((a) => a === value) ?? null;
const recordId = (form: FormData, name = "id") => (/^\d{1,18}$/.test(text(form, name)) ? text(form, name) : null);

export async function setUp(_: Result, form: FormData): Promise<Result> {
  if (!databaseConfigured()) return fail("The database is not connected. Set MONITOR_DATABASE_URL first.");
  // The tables must exist before a failed attempt can be counted. Creating them again changes nothing.
  await applySchema();
  if (await tooManyFailures()) return fail("Too many attempts. Wait 15 minutes and try again.");
  if (!secretMatches(text(form, "key"), process.env.MONITOR_SETUP_KEY)) {
    await recordFailure();
    return fail("That setup key does not match MONITOR_SETUP_KEY. It must be at least 24 characters.");
  }
  const email = text(form, "email").toLowerCase();
  const password = secret(form, "password");
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a full email address.");
  if (password.length < 12) return fail("Use a password of 12 characters or more.");
  const hash = await hashPassword(password);
  const [admin] = await db()`insert into admins (email, password_hash) values (${email}, ${hash})
    on conflict (email) do update set password_hash = excluded.password_hash returning id`;
  await db()`delete from sessions where admin_id = ${admin.id}`;
  await startSession(admin.id);
  redirect("/admin");
}

// Compared when the email is unknown, so both cases take the same time.
let decoy: Promise<string> | undefined;

export async function signIn(_: Result, form: FormData): Promise<Result> {
  if (!databaseConfigured() || !(await schemaReady())) return fail("The dashboard is not set up yet.");
  if (await tooManyFailures()) return fail("Too many attempts. Wait 15 minutes and try again.");
  const [admin] = await db()`select id, password_hash from admins where email = ${text(form, "email").toLowerCase()}`;
  const matches = await verifyPassword(secret(form, "password"), admin?.password_hash ?? (await (decoy ??= hashPassword(newToken()))));
  if (!admin || !matches) {
    await recordFailure();
    return fail("That email and password do not match.");
  }
  await startSession(admin.id);
  redirect("/admin");
}

export async function signOut() {
  await endSession();
  redirect("/admin/login");
}

function readSoftware(form: FormData) {
  const name = text(form, "name", 80);
  const kind = oneOf(text(form, "kind"), Object.keys(KINDS) as (keyof typeof KINDS)[]);
  const address = text(form, "url", 500);
  const repo = text(form, "repo");
  if (!name || !kind) return "Enter a name and choose a type.";
  const url = address ? monitorUrl(address) : null;
  if (address && !url) return "Enter a public address that starts with https://";
  const github = repo ? githubRepo(repo) : null;
  if (repo && !github) return "Enter the repository as owner/name.";
  return { name, kind, url, github };
}

export async function addSoftware(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const s = readSoftware(form);
  if (typeof s === "string") return fail(s);
  await db()`insert into software (name, kind, url, github_repo) values (${s.name}, ${s.kind}, ${s.url}, ${s.github})`;
  return done(`${s.name} added.`);
}

export async function updateSoftware(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  const s = readSoftware(form);
  if (typeof s === "string" || !id) return fail(typeof s === "string" ? s : "Reload the page and try again.");
  await db()`update software set name = ${s.name}, kind = ${s.kind}, url = ${s.url}, github_repo = ${s.github}, active = ${form.get("active") === "on"} where id = ${id}`;
  return done("Changes saved.");
}

export async function importProjects(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const chosen = new Set(form.getAll("project").map(String));
  if (chosen.size === 0) return fail("Choose at least one project.");
  const source = await vercelProjects();
  if (source.state !== "ok") return fail("Vercel is not connected.");
  let added = 0;
  for (const p of source.data.filter((project) => chosen.has(project.id))) {
    const kind = oneOf(text(form, `kind-${p.id}`), Object.keys(KINDS) as (keyof typeof KINDS)[]) ?? "internal";
    const rows = await db()`insert into software (name, kind, url, vercel_project) values (${p.name}, ${kind}, ${p.url && monitorUrl(p.url)}, ${p.id})
      on conflict (vercel_project) do nothing returning id`;
    added += rows.length;
  }
  return done(`${added} ${added === 1 ? "project" : "projects"} added. Run a check to see their status.`);
}

export async function checkNow(): Promise<Result> {
  await requireAdmin();
  const { checked, down } = await runChecks();
  if (checked === 0) return fail("No system has an address to check yet.");
  return done(down === 0 ? `Checked ${checked}. All answered.` : `Checked ${checked}. ${down} did not answer properly.`);
}

export async function createUsageKey(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  if (!id) return fail("Reload the page and try again.");
  const key = newToken();
  await db()`update software set usage_key_hash = ${sha256(key)} where id = ${id}`;
  return done("Copy this key now. It is not shown again, and any earlier key has stopped working.", key);
}

export async function switchInstaller(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const installer = INSTALLERS.find((i) => i.slug === text(form, "file"));
  const enabled = oneOf(text(form, "to"), ["on", "off"] as const);
  if (!installer || !enabled) return fail("Reload the page and try again.");
  await db()`insert into download_settings (file, enabled) values (${installer.slug}, ${enabled === "on"})
    on conflict (file) do update set enabled = excluded.enabled, changed_at = now()`;
  revalidatePath("/downloads");
  revalidatePath("/products/offline-cbt");
  revalidatePath("/api/downloads");
  return done(enabled === "on" ? "Visitors can download it." : "Visitors can no longer download it.");
}

const STATUSES = ["trial", "active", "past_due", "cancelled"] as const;

export async function addSubscription(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const customer = text(form, "customer", 120);
  const plan = text(form, "plan", 80);
  const currency = oneOf(text(form, "currency"), CURRENCIES);
  const billing = oneOf(text(form, "billing"), ["month", "year", "once"] as const);
  const status = oneOf(text(form, "status"), STATUSES);
  const started = text(form, "started");
  const renews = text(form, "renews");
  if (!customer || !plan || !currency || !billing || !status) return fail("Fill in the customer, the plan and each choice.");
  const amount = parseAmount(text(form, "amount"), currency);
  if (amount === null) return fail(`Enter the amount as a number, for example 1,250,000. Leave out the ${currency} sign.`);
  if (!isDay(started) || (renews && !isDay(renews))) return fail("Enter the dates again.");
  if (renews && renews < started) return fail("The renewal date is before the start date.");
  await db().begin(async (sql) => {
    const [found] = await sql`select id from customers where lower(name) = ${customer.toLowerCase()} limit 1`;
    const [row] = found ? [found] : await sql`insert into customers (name, country) values (${customer}, ${text(form, "country", 60) || null}) returning id`;
    await sql`insert into subscriptions (customer_id, software_id, plan, amount_minor, currency, billing, status, started_on, renews_on)
      values (${row.id}, ${recordId(form, "software")}, ${plan}, ${amount}, ${currency}, ${billing}, ${status}, ${started}, ${renews || null})`;
  });
  return done(`${plan} added for ${customer}.`);
}

export async function updateSubscription(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  const status = oneOf(text(form, "status"), STATUSES);
  const renews = text(form, "renews");
  if (!id || !status || (renews && !isDay(renews))) return fail("Check the status and the date.");
  await db()`update subscriptions set status = ${status}, renews_on = ${renews || null} where id = ${id}`;
  return done("Saved.");
}

export async function deleteSubscription(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  if (!id) return fail("Reload the page and try again.");
  if (form.get("sure") !== "on") return fail("Tick the box to confirm.");
  await db()`delete from subscriptions where id = ${id}`;
  return done("Entry deleted.");
}
