import type { ReactNode } from "react";
import { ScrollProgress } from "@/components/scroll-progress";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { UtilityBar } from "@/components/utility-bar";

/** Header, footer and progress bar for public pages. The private /admin area does not use it. */
export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <ScrollProgress />
      <UtilityBar />
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}
