import { ButtonLink } from "@/components/ui/button";
import { OFFLINE_CBT } from "@/content/offline-cbt";

/** Teacher and Student test installers, each with its size and checksum. */
export function OfflineCbtDownloads() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {OFFLINE_CBT.apps.map((app) => (
        <article key={app.name} className="grid content-start gap-4 rounded-lg border border-hairline bg-surface p-6 sm:p-8">
          <h3 className="type-heading-md">{app.name}</h3>
          <p className="type-body-sm text-ink-muted">Version {OFFLINE_CBT.version}. Windows, 64-bit. Setup file, {app.download.size}.</p>
          <ButtonLink variant="line" href={`/download/${app.download.slug}`} className="justify-self-start">
            Download {app.name}
          </ButtonLink>
          <div className="grid gap-1 border-t border-hairline pt-4">
            <p className="type-caption text-ink-muted">SHA-256 checksum of the setup file</p>
            <p className="break-all type-mono-sm text-ink">{app.download.sha256}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
