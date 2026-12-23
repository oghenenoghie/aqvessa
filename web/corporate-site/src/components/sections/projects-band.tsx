import { SectionHead, sectionClass } from "@/components/section-head";
import { ArrowIcon } from "@/components/ui/button";
import { PROJECT_GROUPS, WORKING_PROJECTS } from "@/content/projects";

const projectVisuals = {
  products: { image: "photo-1551288049-bebda4e38f71", number: "01", caption: "PROPRIETARY SOFTWARE / PLATFORMS" },
  organisations: { image: "photo-1486406146926-c627a92ad1ab", number: "02", caption: "DIGITAL EXPERIENCES / ENTERPRISE" },
  demos: { image: "photo-1518770660439-4636190af475", number: "03", caption: "EXPERIMENTS / NEW TECHNOLOGY" },
};

export function ProjectsBand() {
  return (
    <section aria-labelledby="projects-title" className={sectionClass}>
      <div className="wrap">
        <SectionHead eyebrow="Selected work" id="projects-title" title="A portfolio shaped by curiosity and delivery.">
          A selection of products, organisational platforms and technical demonstrations. Each project reflects the evidence available for its current build.
        </SectionHead>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div className="grid gap-1"><span className="type-mono-sm text-brand-text">PORTFOLIO / 2026</span><p className="type-body-sm text-ink-muted">{WORKING_PROJECTS.length} projects with a working deployment or published build.</p></div>
          <a href="/projects" className="link type-body-sm font-medium">Explore the portfolio</a>
        </div>
        <ul className="project-editorial-grid">
          {PROJECT_GROUPS.map((group, index) => {
            const count = WORKING_PROJECTS.filter((project) => project.group === group.id).length;
            const visual = projectVisuals[group.id];
            return (
              <li key={group.id}>
                <a href={`/projects#${group.id}`} className="project-editorial-card">
                  <div className="project-editorial-image" style={{ backgroundImage: `url("https://images.unsplash.com/${visual.image}?auto=format&fit=crop&w=1500&q=85")` }}>
                    <span className="project-editorial-index">{visual.number} / 03</span>
                    <span className="project-editorial-count">{String(count).padStart(2, "0")}</span>
                    <span className="project-editorial-caption">{visual.caption}</span>
                    <span className="project-editorial-open">↗</span>
                  </div>
                  <div className="project-editorial-copy">
                    <div><span className="type-label text-brand-text">{group.label}</span><h3 className="mt-3 type-heading-lg">{group.title}</h3></div>
                    <p className="type-body-sm text-ink-muted">{group.intro}</p>
                    <span className="image-card-more">Browse collection <ArrowIcon /></span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
