import { HeroPayslip } from "@/components/sections/hero-payslip";
import { ButtonLink } from "@/components/ui/button";
import { LINKS } from "@/lib/site";

/** The opening: what Aqvessa makes, beside a small working piece of it. */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="border-b border-hairline bg-ground">
      <div className="wrap grid items-center gap-12 py-12 sm:py-16 lg:min-h-[calc(100svh-122px)] lg:max-h-[960px] lg:grid-cols-[1.1fr_.9fr] lg:gap-16">
        <div className="grid gap-6 sm:gap-8">
          <h1 id="hero-title" className="hero-title rise">Software for work that has to add up.</h1>
          <p className="rise max-w-[46ch] type-body-lg text-ink-muted [animation-delay:90ms]">
            Aqvessa is a Nigerian software company. We make our own payroll and exam platforms, and build systems for other organisations.
          </p>
          <div className="rise flex flex-wrap gap-3 [animation-delay:180ms]">
            <ButtonLink href={LINKS.contact}>Start a project</ButtonLink>
            <ButtonLink href="/projects" variant="line">See our work</ButtonLink>
          </div>
        </div>
        <div className="rise grid gap-4 [animation-delay:260ms]">
          <HeroPayslip />
          <p className="type-body-sm text-ink-muted">
            Example only, using Nigeria&apos;s 2026 tax bands. Rent relief and NHF are left out. <a href="/products#plutus" className="link">Plutus</a>, our payroll product, covers the wider rules.
          </p>
        </div>
      </div>
    </section>
  );
}
