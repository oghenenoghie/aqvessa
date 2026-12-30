import { describe, expect, it } from "vitest";
import { readReport } from "@/lib/monitor/findings";
import { issueBody, supabaseFindings, weeklyDue } from "@/lib/monitor/security-rules";

const finding = { fingerprint: "a", severity: "high", title: "T", detail: "d\nd", location: "l", fix: "f" };

describe("a report from the scanner", () => {
  it("is read, with line breaks removed", () => expect(readReport({ softwareId: "3", results: [{ check: "site", findings: [finding], problem: null }] })?.results[0].findings[0].detail).toBe("d d"));
  it("is refused when any part is out of shape", () => {
    for (const bad of [null, {}, { softwareId: "x", results: [] }, { softwareId: "1", results: [{ check: "other", findings: [] }] }, { softwareId: "1", results: [{ check: "site", findings: [{ ...finding, severity: "huge" }] }] }]) expect(readReport(bad)).toBeNull();
  });
  it("carries no findings when the check failed", () => expect(readReport({ softwareId: "1", results: [{ check: "site", findings: [finding], problem: "down" }] })?.results[0]).toEqual({ check: "site", findings: [], problem: "down" }));
});

it("sends one summary a week, from Monday in Lagos", () => {
  const monday = new Date("2026-12-28T03:30:00Z");
  expect(weeklyDue(null, monday)).toBe(true);
  expect(weeklyDue(new Date("2026-12-27T03:30:00Z"), monday)).toBe(true);
  expect(weeklyDue(monday, new Date("2026-12-31T03:30:00Z"))).toBe(false);
  expect(weeklyDue(monday, new Date("2027-01-04T03:30:00Z"))).toBe(true);
});

it("keeps text from a scan from mentioning people in an issue", () => {
  expect(issueBody({ software: "S", check: "code", severity: "high", location: "l", detail: "`@someone`", fix: "f" })).toContain("`'@someone'`");
});

it("reads Supabase advice", () => expect(supabaseFindings({ lints: [{ name: "rls", title: "RLS off", level: "ERROR", cache_key: "k", detail: "d" }] }, "p")[0]).toMatchObject({ fingerprint: "k", severity: "high" }));
