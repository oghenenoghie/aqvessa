import { describe, expect, it } from "vitest";
import { hashPassword, secretMatches, verifyPassword } from "@/lib/monitor/crypto";
import { daysUntilLimit, formatMoney, githubRepo, health, isDay, monitorUrl, monthlyRecurring, parseAmount, uptime } from "@/lib/monitor/metrics";
import { countInstallers, readNeon, readRailway, readVercelProject } from "@/lib/monitor/sources";

describe("money", () => {
  it("reads amounts exactly, with each currency's own decimals", () => {
    expect(parseAmount("1,250,000", "NGN")).toBe(125_000_000);
    expect(parseAmount("0.1", "USD")).toBe(10);
    expect(parseAmount("12.345", "KWD")).toBe(12_345);
    for (const bad of ["12.345", "-5", "5k", "", "1e5"]) expect(parseAmount(bad, "USD")).toBeNull();
  });
  it("writes amounts in the house style", () => {
    expect(formatMoney({ currency: "NGN", minor: 125_000_000 })).toBe("₦1,250,000");
    expect(formatMoney({ currency: "USD", minor: 310_000 })).toBe("USD 3,100");
    expect(formatMoney({ currency: "KWD", minor: 12_345 })).toBe("KWD 12.345");
  });
  it("counts only active recurring plans and never mixes currencies", () => {
    const sub = (amountMinor: number, currency: string, billing: "month" | "year" | "once", status: "active" | "trial" | "past_due" | "cancelled" = "active") => ({ amountMinor, currency, billing, status });
    expect(monthlyRecurring([sub(1000, "USD", "month"), sub(12_000, "USD", "year"), sub(500, "NGN", "month"), sub(9999, "USD", "once"), sub(700, "USD", "month", "trial"), sub(700, "USD", "month", "past_due")])).toEqual([{ currency: "NGN", minor: 500 }, { currency: "USD", minor: 2000 }]);
    expect(monthlyRecurring([])).toEqual([]);
  });
});

describe("status", () => {
  const now = Date.parse("2026-12-26T12:00:00Z");
  it("does not call old checks healthy", () => {
    expect(health(null, now)).toBe("unchecked");
    expect(health({ at: new Date(now - 60_000), ok: true }, now)).toBe("up");
    expect(health({ at: new Date(now - 60_000), ok: false }, now)).toBe("down");
    expect(health({ at: new Date(now - 3 * 3_600_000), ok: true }, now)).toBe("stale");
  });
  it("never rounds an outage up to 100%", () => {
    expect(uptime(0, 0)).toBeNull();
    expect(uptime(1439, 1440)).toBe("99.9%");
    expect(uptime(5, 5)).toBe("100.0%");
  });
  it("projects when a free database stops", () => {
    const since = new Date("2026-12-01T00:00:00Z");
    const until = new Date("2027-01-01T00:00:00Z");
    expect(daysUntilLimit(20, since, until, now)).toBeNull();
    expect(daysUntilLimit(100, since, until, now)).toBe(0);
    expect(daysUntilLimit(90, since, until, now)).toBeCloseTo(2.83, 1);
  });
});

describe("input", () => {
  it("only checks public HTTPS names", () => {
    expect(monitorUrl("https://www.aqvessa.org")).toBe("https://www.aqvessa.org/");
    for (const bad of ["http://aqvessa.org", "https://localhost", "https://127.0.0.1", "https://169.254.169.254/x", "https://[::1]/", "https://a:b@x.org", "https://x.internal", "https://x.org:8443", "x"]) expect(monitorUrl(bad)).toBeNull();
  });
  it("checks days and repositories", () => {
    expect(isDay("2026-12-26")).toBe(true);
    for (const bad of ["2026-02-30", "26-12-2026", 5, null]) expect(isDay(bad)).toBe(false);
    expect(githubRepo("a/b")).toBe("a/b");
    expect(githubRepo("a/b/../c")).toBeNull();
  });
});

describe("secrets", () => {
  it("verifies the right password only", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterz", stored)).toBe(false);
    expect(await verifyPassword("x", "broken")).toBe(false);
  });
  it("never matches a missing or short secret", () => {
    expect(secretMatches("", undefined)).toBe(false);
    expect(secretMatches("short", "short")).toBe(false);
    expect(secretMatches("a".repeat(32), "a".repeat(32))).toBe(true);
  });
});

describe("hosting services", () => {
  it("reads the newest production deployment and prefers the owner's domain", () => {
    const p = readVercelProject({ id: "p", name: "n", updatedAt: 3, targets: { production: { readyState: "READY", createdAt: 1, alias: ["n.vercel.app", "n-git-main-x.vercel.app", "n.org", "www.n.org"] } }, latestDeployments: [{ target: null, readyState: "READY", createdAt: 9 }, { target: "production", readyState: "ERROR", createdAt: 5 }] });
    expect(p).toMatchObject({ state: "ERROR", url: "https://www.n.org/" });
    expect(readVercelProject({ id: "p", name: "n" })).toMatchObject({ state: null, url: null });
  });
  it("reads Railway's nested lists", () => {
    const edges = (...nodes: unknown[]) => ({ edges: nodes.map((node) => ({ node })) });
    const body = { data: { projects: edges({ name: "p", services: edges({ name: "api", serviceInstances: edges({ latestDeployment: { status: "FAILED", createdAt: "2026-09-07T08:18:33Z" } }) }, { name: "db", serviceInstances: edges({ latestDeployment: null }) }) }) } };
    expect(readRailway(body).map((s) => [s.service, s.state])).toEqual([["api", "FAILED"], ["db", null]]);
  });
  it("turns Neon compute seconds into CU-hours", () => {
    expect(readNeon({ id: "x", name: "x", compute_time_seconds: 36_000, consumption_period_start: "2026-12-01", consumption_period_end: "2027-01-01", created_at: "2026-12-12", owner: { subscription_type: "free_v3" } })).toMatchObject({ cuHours: 10, free: true, since: new Date("2026-12-12") });
  });
  it("counts installers, not checksums", () => {
    expect(countInstallers([{ assets: [{ name: "a.exe", download_count: 4 }, { name: "SHA256SUMS.txt", download_count: 9 }, { name: "a.dmg", download_count: 1 }] }])).toBe(5);
  });
});
