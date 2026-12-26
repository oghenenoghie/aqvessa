/** Pure rules behind the figures on the dashboard. No database and no network, so each one is tested. */

export type Billing = "month" | "year" | "once";
export type SubscriptionStatus = "trial" | "active" | "past_due" | "cancelled";
export type Money = { currency: string; minor: number };

export const CURRENCIES = ["NGN", "USD", "GBP", "EUR", "KWD", "GMD"] as const;
const digits = (currency: string) => new Intl.NumberFormat("en-GB", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** "1,250,000.50" to minor units. Null for anything that is not a plain amount in that currency. */
export function parseAmount(input: string, currency: string): number | null {
  const places = digits(currency);
  const match = input.trim().replace(/,/g, "").match(/^(\d{1,12})(?:\.(\d+))?$/);
  if (!match || (match[2] ?? "").length > places) return null;
  return Number(match[1] + (match[2] ?? "").padEnd(places, "0"));
}

export function formatMoney({ currency, minor }: Money): string {
  const places = digits(currency);
  const amount = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: places }).format(minor / 10 ** places);
  return currency === "NGN" ? `₦${amount}` : `${currency} ${amount}`;
}

/** Recurring revenue per month, one line per currency. Currencies are never added together. */
export function monthlyRecurring(subs: readonly { amountMinor: number; currency: string; billing: Billing; status: SubscriptionStatus }[]): Money[] {
  const totals = new Map<string, number>();
  for (const s of subs) {
    if (s.status !== "active" || s.billing === "once") continue;
    totals.set(s.currency, (totals.get(s.currency) ?? 0) + (s.billing === "year" ? s.amountMinor / 12 : s.amountMinor));
  }
  return [...totals].map(([currency, minor]) => ({ currency, minor: Math.round(minor) })).sort((a, b) => a.currency.localeCompare(b.currency));
}

export type Check = { at: Date; ok: boolean; statusCode: number | null; responseMs: number | null; problem: string | null };
export type Health = "up" | "down" | "stale" | "unchecked";

/** Checks run every 30 minutes and GitHub can start them late, so two hours of silence means the monitor stopped. */
export const STALE_AFTER_MS = 2 * 3_600_000;

export function health(latest: Pick<Check, "at" | "ok"> | null | undefined, now = Date.now()): Health {
  if (!latest) return "unchecked";
  if (now - latest.at.getTime() > STALE_AFTER_MS) return "stale";
  return latest.ok ? "up" : "down";
}

/** Share of checks that passed. Null without checks: no data is not 100%. Rounds down so an outage never shows as 100%. */
export function uptime(passed: number, total: number): string | null {
  return total === 0 ? null : `${(Math.floor((passed / total) * 1000) / 10).toFixed(1)}%`;
}

/** Neon's Free plan stops a project's database for the rest of the month at 100 CU-hours. */
export const NEON_FREE_CU_HOURS = 100;

/** Days until the allowance runs out at this month's average rate, or null when it lasts to the reset. */
export function daysUntilLimit(usedHours: number, since: Date, until: Date, now = Date.now()): number | null {
  if (usedHours >= NEON_FREE_CU_HOURS) return 0;
  const elapsed = (now - since.getTime()) / 86_400_000;
  if (elapsed <= 0 || usedHours <= 0) return null;
  const days = (NEON_FREE_CU_HOURS - usedHours) / (usedHours / elapsed);
  return now + days * 86_400_000 < until.getTime() ? days : null;
}

/** An address the monitor may call: public HTTPS by name, never an IP address or a private host. */
export function monitorUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    const host = url.hostname;
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host) || /\.(local|internal|localhost|test)$/i.test(host)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const githubRepo = (input: string) => (/^[\w.-]+\/[\w.-]+$/.test(input.trim()) ? input.trim() : null);

export const isDay = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

export function ago(at: Date, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - at.getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}
