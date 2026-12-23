/**
 * The worked example in the homepage hero: monthly pay in, payslip out.
 *
 * Personal income tax bands from the Nigeria Tax Act 2025, in force from 1 January 2026, and the
 * 8% minimum employee pension contribution. The example treats all pay as pensionable and leaves
 * out rent relief and NHF. It is an illustration, not the Plutus rules engine.
 */

/** Width of each annual band in naira, and its rate in per cent. The last band has no upper limit. */
const BANDS: readonly (readonly [width: number, rate: number])[] = [
  [800_000, 0],
  [2_200_000, 15],
  [9_000_000, 18],
  [13_000_000, 21],
  [25_000_000, 23],
  [Infinity, 25],
];

export const PENSION_RATE = 8;

export const SALARY = { min: 100_000, max: 3_000_000, step: 50_000, initial: 500_000 } as const;

/** Annual tax in naira on annual chargeable income in naira. */
export function annualTax(chargeable: number): number {
  let left = Math.max(0, chargeable);
  let tax = 0;
  for (const [width, rate] of BANDS) {
    const slice = Math.min(left, width);
    tax += (slice * rate) / 100;
    left -= slice;
    if (left <= 0) break;
  }
  return tax;
}

export type Payslip = { gross: number; tax: number; pension: number; net: number };

/** Monthly figures in whole naira. Net is what is left, so the lines always add up to gross. */
export function payslip(gross: number): Payslip {
  const pension = Math.round((gross * PENSION_RATE) / 100);
  const tax = Math.round(annualTax((gross - pension) * 12) / 12);
  return { gross, tax, pension, net: gross - tax - pension };
}

const naira = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
export const formatNaira = (n: number) => `₦${naira.format(n)}`;
