import type { ReactNode } from "react";
import { signOut } from "@/app/admin/actions";
import { AdminNav } from "@/components/admin/nav";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/monitor/auth";

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <a href="#main" className="sr-only rounded-md border border-hairline bg-surface px-4 py-2 text-ink focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
      <header className="border-b border-hairline bg-ground">
        <div className="wrap flex items-center gap-4 py-4">
          <Logo tone="deep" />
          <span className="ml-auto hidden truncate type-body-sm text-ink-muted sm:block">{admin.email}</span>
          <form action={signOut} className="ml-auto sm:ml-0"><button type="submit" className="min-h-11 cursor-pointer px-2 type-body-sm text-ink hover:text-brand-text">Sign out</button></form>
        </div>
        <AdminNav />
      </header>
      <main id="main" tabIndex={-1} className="wrap py-8 focus:outline-none sm:py-12">{children}</main>
    </>
  );
}
