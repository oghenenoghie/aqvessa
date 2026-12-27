"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import type { Result } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A form for one server action: shows what is happening, then what happened. */
export function ActionForm({
  action, submit, pending: pendingLabel, variant = "line", className, children, label, keep,
}: {
  action: (previous: Result, form: FormData) => Promise<Result>;
  submit: string; pending: string; variant?: "primary" | "line"; className?: string; children?: ReactNode; label?: string;
  /** Keep what was typed. React otherwise puts every field back after an action, even one that failed. */
  keep?: boolean;
}) {
  const [result, run, pending] = useActionState(action, null);
  const submitKept = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  };
  return (
    <form {...(keep ? { onSubmit: submitKept } : { action: run })} className={cn("relative grid gap-4", className)}>
      {children}
      <div className={"flex flex-wrap items-center gap-x-4 gap-y-2"}>
        <Button type="submit" variant={variant} disabled={pending} aria-label={label} className="px-4 py-2 type-body-sm">
          {pending ? pendingLabel : submit}
        </Button>
        <p role="status" className={cn("type-body-sm empty:sr-only", result && !result.ok ? "text-signal-danger" : "text-ink-muted")}>
          {result ? `${result.ok ? "" : "Error: "}${result.message}` : ""}
        </p>
      </div>
      {result?.secret ? <code className="block break-all rounded-md border border-hairline bg-surface-sunk p-3 type-mono select-all">{result.secret}</code> : null}
    </form>
  );
}
