import { databaseConfigured, db } from "@/lib/monitor/db";

/** Installers the owner has turned off. One without a record is on. Throws when the database does not answer. */
export async function installersOff(): Promise<Set<string>> {
  if (!databaseConfigured()) return new Set();
  const rows = await db()<{ file: string }[]>`select file from download_settings where not enabled`;
  return new Set(rows.map((r) => r.file));
}

/**
 * For the public pages. While the site runs, an error keeps the last good page. A build has none to keep, so it
 * shows every installer until the page is next refreshed. Either way, a file that is off is refused when requested.
 */
export async function installersOffForPage(): Promise<Set<string>> {
  try {
    return await installersOff();
  } catch (error) {
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    console.error("[monitor] download settings not read during the build", error instanceof Error ? error.message : error);
    return new Set();
  }
}

/** Null when the file may be sent, otherwise the answer to give instead. */
export async function refusal(slug: string, request: Request): Promise<Response | null> {
  try {
    if (!(await installersOff()).has(slug)) return null;
    return new Response(null, { status: 307, headers: { Location: new URL("/downloads", request.url).toString(), "Cache-Control": "no-store" } });
  } catch (error) {
    // Without an answer there is no telling whether the owner turned this off, so it is not sent.
    console.error("[monitor] download settings not read", error instanceof Error ? error.message : error);
    return new Response("Downloads are not available for a moment. Please try again shortly.", { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  }
}
