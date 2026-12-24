import type { ReactNode } from "react";
import { PageIntroArt } from "@/components/page-intro-art";
import { Pill } from "@/components/ui/pill";

export function PageIntro({
  eyebrow,
  title,
  tag,
  children,
  actions,
}: {
  eyebrow: string;
  title: ReactNode;
  tag?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden border-b border-hairline bg-brand-tint">
      <div className="wrap relative grid gap-10 py-14 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-24">
        <div className="grid content-center gap-6 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3">
            <p className="eyebrow">{eyebrow}</p>
            {tag ? <Pill tone="brand">{tag}</Pill> : null}
          </div>
          <h1 className="max-w-[16ch] type-display-lg text-ink lg:type-display-xl">{title}</h1>
          {children ? <p className="lede max-w-[52ch]">{children}</p> : null}
          {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
          <div className="flex items-center gap-3 border-t border-hairline pt-4 type-caption text-ink-muted">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
            <span>AQvessa Limited / Digital Frontier</span>
          </div>
        </div>
        <div className="rise relative mx-auto w-full max-w-[300px] sm:max-w-[360px] lg:col-span-5 lg:max-w-[440px] lg:justify-self-end">
          <PageIntroArt />
        </div>
      </div>
    </section>
  );
}
