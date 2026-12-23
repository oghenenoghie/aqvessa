"use client";

import { useId, useState } from "react";
import { formatNaira, payslip, PENSION_RATE, SALARY } from "@/lib/payslip";

/** A payslip that recalculates as the salary changes. The server renders the initial example. */
export function HeroPayslip() {
  const id = useId();
  const [gross, setGross] = useState<number>(SALARY.initial);
  const slip = payslip(gross);
  const share = (n: number) => `${(n / slip.gross) * 100}%`;

  const lines = [
    { label: "Income tax (PAYE)", value: slip.tax, swatch: "bg-on-brand" },
    { label: `Pension, ${PENSION_RATE}%`, value: slip.pension, swatch: "bg-ink-muted" },
  ];

  return (
    <div role="group" aria-label="Example payslip" className="payslip rounded-lg bg-ink text-on-brand">
      <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-7">
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor={id} className="type-body font-medium">Monthly salary</label>
          <span className="type-heading-md tabular-nums">{formatNaira(slip.gross)}</span>
        </div>
        <input
          id={id}
          type="range"
          min={SALARY.min}
          max={SALARY.max}
          step={SALARY.step}
          value={gross}
          onChange={(e) => setGross(Number(e.target.value))}
          aria-valuetext={`${formatNaira(slip.gross)} a month, take-home pay ${formatNaira(slip.net)}`}
          className="payslip-range mt-3"
        />
        <dl className="mt-5 border-t border-on-brand/20">
          {lines.map((line) => (
            <div key={line.label} className="flex items-center justify-between gap-4 border-b border-on-brand/20 py-4 type-body">
              <dt className="flex items-center gap-3">
                <span aria-hidden="true" className={`size-3 flex-none ${line.swatch}`} />
                {line.label}
              </dt>
              <dd className="whitespace-nowrap tabular-nums">−{formatNaira(line.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div aria-hidden="true" className="flex h-3 bg-brand">
        <span className="ml-auto h-full bg-on-brand" style={{ width: share(slip.tax) }} />
        <span className="h-full bg-ink-muted" style={{ width: share(slip.pension) }} />
      </div>
      <div className="grid gap-1 rounded-b-lg bg-brand px-5 py-6 sm:px-8 sm:py-7">
        <span className="type-body font-medium">Take-home pay</span>
        <span className="payslip-net tabular-nums">{formatNaira(slip.net)}</span>
      </div>
    </div>
  );
}
