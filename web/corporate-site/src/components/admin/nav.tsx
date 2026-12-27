"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  ["/admin", "Overview"],
  ["/admin/software", "Software"],
  ["/admin/infrastructure", "Hosting"],
  ["/admin/customers", "Customers"],
  ["/admin/invoices", "Invoices"],
  ["/admin/usage", "Downloads"],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="overflow-x-auto [scrollbar-width:none]">
      <ul className="wrap flex gap-3 sm:gap-6">
        {ITEMS.map(([href, label]) => {
          const current = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <li key={href} className="flex-none">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "block border-b-2 py-3 type-body-sm no-underline transition-colors duration-120 focus-visible:-outline-offset-2",
                  current ? "border-brand text-ink" : "border-transparent text-ink-muted hover:text-ink",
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
