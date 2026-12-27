import { describe, expect, it } from "vitest";
import { INSTALLERS } from "@/content/installers";
import { offFrom } from "@/lib/monitor/installers";

const plutus = ["plutus-windows", "plutus-mac", "plutus-linux"];

describe("which installers are off", () => {
  it("keeps Plutus off, and everything else on, until the owner chooses", () => {
    expect([...offFrom([])]).toEqual(plutus);
  });
  it("follows the owner's choice", () => {
    expect([...offFrom([{ file: "plutus-windows", enabled: true }, { file: "cbt-trust-root", enabled: false }])]).toEqual(["cbt-trust-root", "plutus-mac", "plutus-linux"]);
  });
  it("gives every installer its own name in links", () => {
    expect(new Set(INSTALLERS.map((i) => i.slug)).size).toBe(INSTALLERS.length);
  });
});
