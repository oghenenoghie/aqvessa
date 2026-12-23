import { SectionHead, sectionClass } from "@/components/section-head";
import { StageMeter } from "@/components/stage-meter";
import { ArrowIcon } from "@/components/ui/button";
import { Chip } from "@/components/ui/pill";
import { PRODUCTS } from "@/content/products";
import { formatDate } from "@/lib/dates";

const productImages = {
  plutus: "photo-1551288049-bebda4e38f71",
  "intelligent-cbt": "photo-1509062522246-3755977927d7",
};

export function ProductsBand() {
  return (
    <section className={`${sectionClass} band-surface`} aria-labelledby="products-title">
      <div className="wrap">
        <SectionHead eyebrow="Products" id="products-title" title="Purpose-built products. Designed for the work behind the work.">
          We build software around real operational needs, and publish each product's current development stage so visitors can see what is ready and what is still being built.
        </SectionHead>
        <ul className="product-image-grid">
          {PRODUCTS.map((product, index) => (
            <li key={product.slug} className="product-image-card">
              <div className="product-image-cover" style={{ backgroundImage: `url("https://images.unsplash.com/${productImages[product.slug as keyof typeof productImages]}?auto=format&fit=crop&w=1400&q=85")` }}>
                <span className="product-image-kicker">AQVESSA / PRODUCT {String(index + 1).padStart(2, "0")}</span>
                <span className="product-image-watermark">{product.name === "Plutus" ? "P" : "C"}</span>
                <span className="product-image-caption">{product.name === "Plutus" ? "BUSINESS OPERATIONS / SYSTEMS" : "EDUCATION / ASSESSMENT"}</span>
              </div>
              <div className="product-image-body">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="type-label text-brand-text">Product profile</span>
                  <span className="type-caption text-ink-muted">Verified {formatDate(product.asOf)}</span>
                </div>
                <h3 className="mt-4 type-heading-lg">{product.name}</h3>
                <p className="mt-3 max-w-[60ch] type-body text-ink-muted">{product.summary}</p>
                <div className="mt-5 flex flex-wrap gap-2">{product.areas.slice(0, 4).map((area) => <Chip key={area}>{area}</Chip>)}</div>
                <div className="mt-7 grid gap-5 border-t border-hairline pt-5">
                  <StageMeter stage={product.stage} />
                  <a href={`/products#${product.slug}`} className="inline-flex items-center gap-2 justify-self-start type-body-sm font-semibold text-brand-text no-underline transition-colors hover:text-brand-deep">Explore product <ArrowIcon /></a>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-5">
          <p className="type-body-sm text-ink-muted">Development stages are reviewed against each product's repository.</p>
          <a href="/products" className="link type-body-sm font-medium">View all product information</a>
        </div>
      </div>
    </section>
  );
}
