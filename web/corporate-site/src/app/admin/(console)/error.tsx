"use client";

import { Button } from "@/components/ui/button";

export default function ConsoleError({ reset }: { reset: () => void }) {
  return (
    <div className="grid justify-items-start gap-4">
      <h1 className="type-heading-md">The dashboard could not load this page</h1>
      <p className="type-body-sm text-ink-muted">The database may be asleep, over its monthly allowance or not set up. Try again, then check its status in Neon.</p>
      <Button variant="line" onClick={reset}>Try again</Button>
    </div>
  );
}
