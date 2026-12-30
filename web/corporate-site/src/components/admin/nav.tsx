"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const ITEMS = [
  ["/admin", "Overview"],
  ["/admin/software", "Software"],
  ["/admin/infrastructure", "Hosting"],
  ["/admin/security", "Security"],
  ["/admin/updates", "Updates"],
  ["/admin/customers", "Customers"],
  ["/admin/invoices", "Invoices"],
  ["/admin/usage", "Downloads"],
] as const;

export function AdminNav({ onChoose }: { onChoose?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard">
      <ul className="grid gap-1">
        {ITEMS.map(([href, label]) => {
          const current = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onChoose}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-md px-3 type-body-sm no-underline transition-colors duration-120 focus-visible:outline-offset-0",
                  current ? "bg-brand-tint font-medium text-brand-text" : "text-ink-muted hover:bg-surface hover:text-ink",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The same sidebar on a phone or tablet: a drawer. The dialog element holds the focus and closes on Escape. */
export function AdminMenu({ logo, children }: { logo: ReactNode; children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  useEffect(() => {
    // Turning a tablet can bring up the fixed sidebar, so an open drawer must not stay over it.
    const wide = window.matchMedia("(min-width: 64rem)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-hairline bg-surface px-4 type-body-sm text-ink hover:border-ink">
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 3.5h14M1 8h14M1 12.5h14" /></svg>
        Menu
      </button>
      <dialog
        ref={drawer} aria-label="Dashboard menu" onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-hairline bg-ground text-ink backdrop:bg-deep/80"
      >
        <div className="flex h-full flex-col gap-6 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-4">
            {logo}
            <button type="button" onClick={close} className="min-h-11 cursor-pointer px-2 type-body-sm text-ink hover:text-brand-text">Close</button>
          </div>
          <AdminNav onChoose={close} />
          <div className="mt-auto border-t border-hairline pt-4">{children}</div>
        </div>
      </dialog>
    </>
  );
}
