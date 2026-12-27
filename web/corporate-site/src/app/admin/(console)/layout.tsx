import type { ReactNode } from "react";
import { signOut } from "@/app/admin/actions";
import { AdminMenu, AdminNav } from "@/components/admin/nav";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/monitor/auth";

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const account = (
    <>
      <p className="truncate px-3 type-caption text-ink-muted" title={admin.email}>{admin.email}</p>
      <form action={signOut}><button type="submit" className="min-h-11 w-full cursor-pointer rounded-md px-3 text-left type-body-sm text-ink hover:bg-surface">Sign out</button></form>
    </>
  );
  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only rounded-md border border-hairline bg-surface px-4 py-2 text-ink focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 overflow-y-auto border-r border-hairline bg-ground px-4 py-6 lg:flex">
        <div className="px-3"><Logo tone="deep" /></div>
        <AdminNav />
        <div className="mt-auto border-t border-hairline pt-4">{account}</div>
      </aside>
      <header className="sticky top-0 z-40 border-b border-hairline bg-ground lg:hidden">
        <div className="wrap flex items-center justify-between gap-4 py-3">
          <Logo tone="deep" />
          <AdminMenu logo={<Logo tone="deep" />}>{account}</AdminMenu>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="wrap min-w-0 py-8 focus:outline-none sm:py-12">{children}</main>
    </div>
  );
}
