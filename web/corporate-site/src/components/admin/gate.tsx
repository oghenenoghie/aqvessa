import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export function Gate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-4 py-12">
      <Logo tone="deep" />
      <h1 className="type-heading-md">{title}</h1>
      {children}
    </main>
  );
}
