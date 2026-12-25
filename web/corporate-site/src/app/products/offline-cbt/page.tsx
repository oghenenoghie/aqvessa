import type { Metadata } from "next";
import Image from "next/image";
import { FactList } from "@/components/fact-list";
import { PageIntro } from "@/components/page-intro";
import { SectionHead, sectionClass } from "@/components/section-head";
import { StageMeter } from "@/components/stage-meter";
import { ArrowIcon, ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/pill";
import { OFFLINE_CBT } from "@/content/offline-cbt";
import { PAGES } from "@/content/pages";
import { stageOf } from "@/content/products";
import { formatDate } from "@/lib/dates";
import { pageMetadata } from "@/lib/metadata";
import studentExam from "../../../../public/products/offline-cbt/student-exam.png";
import teacherReview from "../../../../public/products/offline-cbt/teacher-review.png";

const page = PAGES.offlineCbt;

export const metadata: Metadata = pageMetadata(page, "/products/offline-cbt");

const SCREENS = [
  { image: studentExam, alt: "Student app showing a diagram question about the water cycle, with numbered points to label.", caption: "Student app: a diagram question during an exam." },
  { image: teacherReview, alt: "Teacher app showing imported responses and an essay answer with a field for its mark.", caption: "Teacher app: marking a candidate's answers." },
] as const;

export default function OfflineCbtPage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <PageIntro
        eyebrow={page.label}
        title={page.title}
        tag={stageOf(OFFLINE_CBT.stage).name}
        actions={
          <>
            <ButtonLink href="#download">
              Download the test version <ArrowIcon />
            </ButtonLink>
            <ButtonLink variant="line" href="/contact#enquiry">
              Ask about Offline CBT
            </ButtonLink>
          </>
        }
      >
        {page.lead}
      </PageIntro>

      <section aria-labelledby="apps-title" className={sectionClass}>
        <div className="wrap">
          <SectionHead eyebrow="Two apps" id="apps-title" title="One for teachers, one for students.">
            Each app is installed separately. The Student app has no teacher tools in it.
          </SectionHead>
          <div className="grid gap-6 lg:grid-cols-2">
            {OFFLINE_CBT.apps.map((app) => (
              <article key={app.name} className="grid content-start gap-3 rounded-lg border border-hairline bg-surface p-6 sm:p-8">
                <h3 className="type-heading-md">{app.name}</h3>
                <p className="type-body text-ink-muted">{app.text}</p>
                <ul className="brand-list mt-3">
                  {app.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="screens-title" className={sectionClass}>
        <div className="wrap">
          <SectionHead eyebrow="Screens" id="screens-title" title="What it looks like.">
            Screens from the current development version, with made-up names and answers.
          </SectionHead>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            {SCREENS.map((screen) => (
              <figure key={screen.caption} className="grid gap-3">
                <Image src={screen.image} alt={screen.alt} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full rounded-lg border border-hairline" />
                <figcaption className="type-body-sm text-ink-muted">{screen.caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="steps-title" className={sectionClass}>
        <div className="wrap">
          <SectionHead eyebrow="How it works" id="steps-title" title="From question to result in five steps." />
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {OFFLINE_CBT.steps.map((step, i) => (
              <li key={step.title} className="grid content-start gap-3 rounded-lg border border-hairline bg-surface p-6">
                <span className="type-mono-sm text-brand-text">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="type-body-lg font-semibold">{step.title}</h3>
                <p className="type-body-sm text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
          <h3 className="mt-12 type-heading-md">Nine question types</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {OFFLINE_CBT.questionTypes.map((type) => (
              <li key={type} className="flex">
                <Chip>{type}</Chip>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="download" aria-labelledby="download-title" className={`${sectionClass} scroll-mt-24`}>
        <div className="wrap">
          <SectionHead eyebrow="Test version" id="download-title" title="Try it on Windows.">
            This version is for trying out only. We have not finished testing it on Windows computers, so it is not ready for real exams.
          </SectionHead>
          <div className="grid gap-6 lg:grid-cols-2">
            {OFFLINE_CBT.apps.map((app) => (
              <article key={app.name} className="grid content-start gap-4 rounded-lg border border-hairline bg-surface p-6 sm:p-8">
                <h3 className="type-heading-md">{app.name}</h3>
                <p className="type-body-sm text-ink-muted">Windows, 64-bit. Zip file, {app.download.size}.</p>
                <ButtonLink variant="line" href={app.download.href} download className="justify-self-start">
                  Download {app.name}
                </ButtonLink>
                <div className="grid gap-1 border-t border-hairline pt-4">
                  <p className="type-caption text-ink-muted">SHA-256 checksum of the zip file</p>
                  <p className="break-all type-mono-sm text-ink">{app.download.sha256}</p>
                </div>
              </article>
            ))}
          </div>
          <h3 className="mt-12 type-heading-md">Before you install</h3>
          <ul className="brand-list mt-4">
            {OFFLINE_CBT.installNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="status-title" className={sectionClass}>
        <div className="wrap grid gap-12 lg:grid-cols-12">
          <div className="grid content-start gap-6 lg:col-span-4">
            <h2 id="status-title" className="type-heading-lg">
              Where it stands.
            </h2>
            <StageMeter stage={OFFLINE_CBT.stage} />
            <p className="type-body-sm text-ink-muted">
              Checked against the product&apos;s repository on <time dateTime={OFFLINE_CBT.asOf}>{formatDate(OFFLINE_CBT.asOf)}</time>.
            </p>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <FactList facts={OFFLINE_CBT.facts} className="border-y border-hairline" />
          </div>
        </div>
      </section>
    </main>
  );
}
