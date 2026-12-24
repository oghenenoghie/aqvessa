import type { Metadata } from "next";
import { OrganizationJsonLd } from "@/components/organization-json-ld";
import { CinematicHome } from "@/components/cinematic/cinematic-home";
import { SITE } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const title = `${SITE.name}: technology and software engineering`;
  return {
    title: { absolute: title },
    description: SITE.description,
    alternates: { canonical: "/" },
    openGraph: { title, description: SITE.description, url: SITE.url, siteName: SITE.name, type: "website", locale: "en_NG" },
    twitter: { card: "summary_large_image", title, description: SITE.description },
  };
}

export default function HomePage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <OrganizationJsonLd />
      <CinematicHome />
    </main>
  );
}
