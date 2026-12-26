import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { installersOffForPage } from "@/lib/monitor/installers";

/** The download button, or a plain sentence while the owner has the installer turned off. */
export async function InstallerLink({ slug, children }: { slug: string; children: ReactNode }) {
  if ((await installersOffForPage()).has(slug)) {
    return <p className="justify-self-start rounded-md border border-dashed border-hairline px-4 py-3 type-body-sm text-ink-muted">Not available to download at the moment</p>;
  }
  return <ButtonLink variant="line" href={`/download/${slug}`} className="justify-self-start">{children}</ButtonLink>;
}
