import type { ReactNode } from "react";
import { controlClass } from "@/components/ui/field";
import { ago, type Check, type Health } from "@/lib/monitor/metrics";
import type { Source } from "@/lib/monitor/sources";
import { cn } from "@/lib/utils";

export const control = cn(controlClass, "min-h-11 py-2 type-body-sm");

const TONE = {
  good: ["●", "text-signal-success"],
  bad: ["✕", "text-signal-danger"],
  warn: ["▲", "text-signal-warning"],
  quiet: ["–", "text-ink-muted"],
} as const;
export type Tone = keyof typeof TONE;

/** A mark, a colour and a word: never colour alone. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  const [mark, colour] = TONE[tone];
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap type-body-sm", colour)}>
      <span aria-hidden="true" className="w-3 text-center type-caption">{mark}</span>
      {children}
    </span>
  );
}

const HEALTH: Record<Health, [Tone, string]> = { up: ["good", "Up"], down: ["bad", "Down"], stale: ["warn", "Not checked lately"], unchecked: ["quiet", "Not checked yet"] };
export const HealthStatus = ({ value }: { value: Health }) => <Status tone={HEALTH[value][0]}>{HEALTH[value][1]}</Status>;

export function Section({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mt-12 first:mt-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="type-heading-md">{title}</h2>
        {aside ? <div className="type-body-sm text-ink-muted">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-md border border-dashed border-hairline p-6 type-body-sm text-ink-muted">{children}</div>
);

/** Shows the data, or says exactly which setting is missing or what went wrong. */
export function FromSource<T>({ source, name, children }: { source: Source<T>; name: string; children: (data: T) => ReactNode }) {
  if (source.state === "ok") return children(source.data);
  if (source.state === "off") {
    return <Empty>{name} is not connected. Add <code className="type-mono text-ink">{source.needs}</code> to the website settings in Vercel, then redeploy.</Empty>;
  }
  return <Empty><span className="text-signal-danger">Error:</span> {name} could not be read. {source.message}</Empty>;
}

export function Table({ caption, head, children }: { caption: string; head: readonly (string | [string, "right"])[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-md border border-hairline" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full border-collapse text-left type-body-sm [&_td]:border-t [&_td]:border-hairline [&_td]:px-4 [&_td]:py-3 [&_td]:align-top">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface-sunk text-ink-muted">
          <tr>
            {head.map((h) => {
              const [label, side] = typeof h === "string" ? [h, "left"] : h;
              return <th key={label} scope="col" className={cn("whitespace-nowrap px-4 py-3 font-medium", side === "right" && "text-right")}>{label}</th>;
            })}
          </tr>
        </thead>
        <tbody className="bg-surface">{children}</tbody>
      </table>
    </div>
  );
}

const SLOTS = 48;

/** The last 48 checks, oldest on the left. Height as well as colour tells a failure from a pass. */
export function CheckStrip({ checks }: { checks: readonly Check[] }) {
  const failed = checks.filter((c) => !c.ok).length;
  const slots = [...Array.from({ length: SLOTS - checks.length }, () => null), ...checks];
  return (
    <div role="img" aria-label={checks.length ? `Last ${checks.length} checks: ${failed} failed` : "No checks yet"} className="flex h-8 w-full items-end gap-0.5">
      {slots.map((c, i) => (
        <span
          key={i}
          title={c ? `${ago(c.at)}: ${c.ok ? `answered in ${c.responseMs} ms` : c.problem}` : undefined}
          className={cn("min-w-px flex-1 rounded-sm", c === null ? "h-1 bg-hairline" : c.ok ? "h-4 bg-signal-success" : "h-8 bg-signal-danger")}
        />
      ))}
    </div>
  );
}

export const FieldRow = ({ label, name, children }: { label: string; name: string; children: ReactNode }) => (
  <div className="grid content-start gap-2">
    <label htmlFor={name} className="type-body-sm font-medium">{label}</label>
    {children}
  </div>
);
