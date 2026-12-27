import { INSTALLERS } from "@/content/installers";
import { installersOffForPage } from "@/lib/monitor/installers";

/**
 * Which installers can be downloaded, for our other websites to show the right button. Holds nothing private.
 * Kept as a static file that the dashboard refreshes on every switch, so reading it never wakes the database.
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const off = await installersOffForPage();
  return Response.json({ available: Object.fromEntries(INSTALLERS.map((i) => [i.slug, !off.has(i.slug)])) });
}
