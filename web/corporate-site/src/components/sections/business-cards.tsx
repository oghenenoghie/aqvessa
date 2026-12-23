import { SectionHead, sectionClass } from "@/components/section-head";
import { ArrowIcon } from "@/components/ui/button";
import { BUSINESS_AREAS, type BusinessArea } from "@/content/business";

const imagery: Record<string, string> = {
  "software-engineering": "photo-1518770660439-4636190af475",
  "technology-solutions": "photo-1558494949-ef010cbdcc31",
  "digital-services": "photo-1498050108023-c5249f4df085",
  commerce: "photo-1556742049-0cfed4f6a45d",
  "research-and-innovation": "photo-1451187580459-43490279c0fa",
};

const photo = (slug: string) => `https://images.unsplash.com/${imagery[slug]}?auto=format&fit=crop&w=1500&q=85`;

function More({ children = "Explore capability" }: { children?: string }) {
  return <span className="image-card-more">{children} <ArrowIcon /></span>;
}

function CardTop({ area, label }: { area: BusinessArea; label: string }) {
  return <div className="image-card-top"><span>{label}</span><span>AREA / {area.number}</span></div>;
}

export function BusinessCards() {
  const byTier = (tier: BusinessArea["tier"]) => BUSINESS_AREAS.filter((area) => area.tier === tier);
  const [primary] = byTier("primary");
  return (
    <section aria-labelledby="areas-title" className={sectionClass}>
      <div className="wrap">
        <SectionHead eyebrow="What we do" id="areas-title" title="Five business areas. One connected engineering mindset.">
          From enterprise software to digital infrastructure, our capabilities connect technology, design and practical business outcomes.
        </SectionHead>
        <a href={`/business#${primary.slug}`} className="capability-feature-card image-card">
          <div className="image-card-photo" style={{ backgroundImage: `url("${photo(primary.slug)}")` }} role="img" aria-label="Macro photograph of a sophisticated computer circuit board" />
          <div className="image-card-shade" />
          <div className="capability-feature-content">
            <CardTop area={primary} label="Core capability" />
            <div className="grid gap-4">
              <span className="type-mono-sm text-brand-text">01 / ENGINEERED SYSTEMS</span>
              <h3 className="type-display-lg max-w-[12ch]">{primary.name}</h3>
              <p className="max-w-[48ch] type-body-lg text-white/75">{primary.summary}</p>
              <ul className="capability-pills">{primary.covers.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
            <More />
          </div>
          <span className="image-card-index">01</span>
        </a>
        <ul className="capability-image-grid">
          {byTier("supporting").map((area) => (
            <li key={area.slug}>
              <a href={`/business#${area.slug}`} className="image-card capability-image-card">
                <div className="image-card-photo" style={{ backgroundImage: `url("${photo(area.slug)}")` }} role="img" aria-label={area.name} />
                <div className="image-card-shade" />
                <div className="capability-image-content">
                  <CardTop area={area} label="Capability" />
                  <div className="grid gap-3">
                    <h3 className="type-heading-lg">{area.name}</h3>
                    <p className="max-w-[42ch] type-body-sm text-white/75">{area.summary}</p>
                  </div>
                  <More />
                </div>
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-10 grid gap-5">
          <p className="type-label text-ink-muted">Additional business areas</p>
          <ul className="capability-secondary-grid">
            {byTier("secondary").map((area) => (
              <li key={area.slug}>
                <a href={`/business#${area.slug}`} className="image-card capability-secondary-card">
                  <div className="image-card-photo" style={{ backgroundImage: `url("${photo(area.slug)}")` }} role="img" aria-label={area.name} />
                  <div className="image-card-shade" />
                  <div className="capability-image-content">
                    <CardTop area={area} label="Capability" />
                    <h3 className="type-heading-md">{area.name}</h3>
                    <p className="type-body-sm text-white/75">{area.summary}</p>
                    <More>Explore area</More>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
