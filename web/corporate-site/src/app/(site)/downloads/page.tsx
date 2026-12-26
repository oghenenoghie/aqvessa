import type { Metadata } from "next";
import { InstallerLink } from "@/components/installer-link";
import { OfflineCbtDownloads } from "@/components/offline-cbt-downloads";
import { PageIntro } from "@/components/page-intro";
import { SectionHead, sectionClass } from "@/components/section-head";
import { ButtonLink } from "@/components/ui/button";
import { PAGES } from "@/content/pages";
import { pageMetadata } from "@/lib/metadata";

const page = PAGES.downloads;
const release = "https://github.com/oghenenoghie/cbt/releases/latest/download";

export const metadata: Metadata = pageMetadata(page, "/downloads");

/** The dashboard refreshes this page at once when an installer is turned on or off. This is the fallback. */
export const revalidate = 86400;

export default function DownloadsPage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <PageIntro eyebrow={page.label} title={page.title}>
        {page.lead}
      </PageIntro>

      <section aria-labelledby="offline-cbt-title" className={sectionClass}>
        <div className="wrap">
          <SectionHead id="offline-cbt-title" eyebrow="For schools" title="Offline CBT, test version.">
            Two Windows apps for running exams without the internet. This version is for trying out only and is not ready for real exams.
          </SectionHead>
          <OfflineCbtDownloads />
          <p className="mt-6 type-body-sm text-ink-muted">
            Read the{" "}
            <a href="/products/offline-cbt#download" className="link">
              installation notes
            </a>{" "}
            before you run an installer.
          </p>
        </div>
      </section>

      <section aria-labelledby="trust-root-title" className={sectionClass}>
        <div className="wrap grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="type-label text-brand-text">For CBT administrators only · Windows · x64</p>
            <h2 id="trust-root-title" className="type-heading-lg mt-3">CBT offline trust-root utility</h2>
            <p className="type-body-lg mt-4 text-ink-muted">
              This is not an exam app. The utility creates an encrypted Ed25519 root private key and a matching public-key
              export on your own workstation. It does not connect to the CBT backend and does not
              upload key material.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <InstallerLink slug="cbt-trust-root">Download trust-root utility</InstallerLink>
              <ButtonLink variant="line" href={`${release}/SHA256SUMS.txt`} target="_blank" rel="noopener noreferrer">
                SHA-256 checksum
              </ButtonLink>
            </div>
            <p className="mt-4 type-caption text-ink-muted">
              Download the checksum file and verify the executable before running it.
            </p>
          </div>
          <aside className="lg:col-span-4 lg:col-start-9 rounded-lg border border-hairline bg-surface p-6">
            <h3 className="type-body-lg font-medium">Before you run it</h3>
            <ul className="brand-list mt-4">
              <li>Use a dedicated offline Windows workstation.</li>
              <li>Use an empty folder on a BitLocker-encrypted NTFS drive.</li>
              <li>Keep root-private.pem offline and back it up encrypted.</li>
              <li>Share only the public key and independently verified fingerprint.</li>
              <li>Never upload or email the private key or passphrase.</li>
            </ul>
          </aside>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="wrap">
          <SectionHead id="downloads-security-title" eyebrow="Security notice" title="Protect the root key.">
            This is an administrative security utility, not a general CBT installer. The Windows
            executable is not code-signed in this release pipeline, so verify its SHA-256 checksum
            and download it only from this official page or the linked CBT GitHub release.
          </SectionHead>
          <p className="type-body-sm text-ink-muted">
            The utility only generates the root key pair. It does not create trust sets, rotate the
            operational signing key, or activate version 2 artifact verification.
          </p>
        </div>
      </section>
    </main>
  );
}
