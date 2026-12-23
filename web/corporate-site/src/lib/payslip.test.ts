import { describe, expect, it } from "vitest";
import { annualTax, payslip, SALARY } from "./payslip";

describe("annualTax", () => {
  it.each([
    [0, 0],
    [800_000, 0],
    [3_000_000, 330_000],
    [3_162_000, 359_160],
    [12_000_000, 1_950_000],
    [25_000_000, 4_680_000],
    [50_000_000, 10_430_000],
    [51_000_000, 10_680_000],
  ])("taxes %i at %i", (income, tax) => expect(annualTax(income)).toBe(tax));

  it("never goes negative", () => expect(annualTax(-1)).toBe(0));
});

describe("payslip", () => {
  it("works out the initial example", () => {
    expect(payslip(500_000)).toEqual({ gross: 500_000, tax: 65_300, pension: 40_000, net: 394_700 });
  });

  it("adds up at every step of the slider", () => {
    for (let gross = SALARY.min; gross <= SALARY.max; gross += SALARY.step) {
      const p = payslip(gross);
      expect(p.net + p.tax + p.pension).toBe(gross);
      expect(Math.min(p.net, p.tax, p.pension)).toBeGreaterThanOrEqual(0);
    }
  });
});
