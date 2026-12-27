import { INSTALLERS } from "@/content/installers";
import { databaseConfigured, db } from "@/lib/monitor/db";

/** The installers that are off, given the owner's choices. One without a choice is on, unless it starts as off. */
export function offFrom(choices: readonly { file: string; enabled: boolean }[]): Set<string> {
  const chosen = new Map(choices.map((c) => [c.file, c.enabled]));
  return new Set(INSTALLERS.filter((i) => !(chosen.get(i.slug) ?? !i.startsOff)).map((i) => i.slug));
}

/** Installers that are off now. Throws when the database does not answer. */
export async function installersOff(): Promise<Set<string>> {
  if (!databaseConfigured()) return offFrom([]);
  return offFrom(await db()<{ file: string; enabled: boolean }[]>`select file, enabled from download_settings`);
}

/**
 * For the public pages. While the site runs, an error keeps the last good page. A build has none to keep, so it
 * shows each installer as it starts until the page is next refreshed. Either way, a file that is off is refused when requested.
 */
export async function installersOffForPage(): Promise<Set<string>> {
  try {
    return await installersOff();
  } catch (error) {
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    console.error("[monitor] download settings not read during the build", error instanceof Error ? error.message : error);
    return offFrom([]);
  }
}

/** Null when the file may be sent, otherwise the answer to give instead. */
export async function refusal(slug: string, request: Request): Promise<Response | null> {
  try {
    if (!(await installersOff()).has(slug)) return null;
    return new Response(null, { status: 307, headers: { Location: new URL(INSTALLERS.find((i) => i.slug === slug)?.offPage ?? "/downloads", request.url).toString(), "Cache-Control": "no-store" } });
  } catch (error) {
    // Without an answer there is no telling whether the owner turned this off, so it is not sent.
    console.error("[monitor] download settings not read", error instanceof Error ? error.message : error);
    return new Response("Downloads are not available for a moment. Please try again shortly.", { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  }
}
