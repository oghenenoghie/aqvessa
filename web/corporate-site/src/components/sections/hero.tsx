import { FrontierCore } from "@/components/sections/frontier-core";
import { HeroPayslip } from "@/components/sections/hero-payslip";
import { ButtonLink } from "@/components/ui/button";
import { LINKS } from "@/lib/site";

/** Cinematic opening: the AQVESSA intelligence core, with a real interactive product detail. */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="frontier-hero relative isolate overflow-hidden border-b border-hairline bg-ground">
      <div className="frontier-hero-grid" aria-hidden="true" />
      <div className="wrap relative z-10 grid items-center gap-5 pb-16 pt-10 sm:pb-20 lg:min-h-[calc(100svh-122px)] lg:grid-cols-[.88fr_1.12fr] lg:gap-8 lg:py-10">
        <div className="relative z-20 grid content-center gap-6 sm:gap-8">
          <p className="eyebrow rise">Independent technology company · Nigeria</p>
          <h1 id="hero-title" className="hero-title hero-title-frontier rise [animation-delay:80ms]">
            Engineering <span>intelligence.</span><br />Building tomorrow.
          </h1>
          <p className="rise max-w-[47ch] type-body-lg text-ink-muted [animation-delay:150ms]">
            We design and engineer intelligent digital systems that help businesses operate, innovate and scale.
          </p>
          <div className="rise flex flex-wrap gap-3 [animation-delay:220ms]">
            <ButtonLink href={LINKS.contact}>Start a project</ButtonLink>
            <ButtonLink href="/projects" variant="line">Explore our work</ButtonLink>
          </div>
          <div className="rise mt-2 flex flex-wrap gap-x-6 gap-y-2 border-t border-hairline pt-5 type-mono-sm text-ink-muted [animation-delay:300ms]">
            <span><i className="status-pulse" aria-hidden="true" /> ENGINEERED FOR IMPACT</span>
            <span>SOFTWARE / AI / INFRASTRUCTURE</span>
          </div>
        </div>
        <div className="relative min-w-0">
          <FrontierCore />
          <div className="hero-proof-card rise [animation-delay:420ms]">
            <span className="type-label text-brand-text">Built for real operations</span>
            <div className="mt-2 flex items-end justify-between gap-4">
              <div><strong className="block font-display text-2xl tracking-tight">Plutus</strong><span className="type-caption text-ink-muted">HR · Payroll · Business</span></div>
              <a href="/products#plutus" className="type-body-sm font-semibold text-brand-text underline underline-offset-4">Explore product →</a>
            </div>
          </div>
          <div className="hero-payslip-card"><HeroPayslip /></div>
        </div>
      </div>
      <div className="hero-bottom-note wrap relative z-10"><span>01 / DIGITAL FRONTIER</span><span>SCROLL TO EXPLORE ↓</span></div>
    </section>
  );
}
