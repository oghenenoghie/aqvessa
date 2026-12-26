import { runChecks } from "@/lib/monitor/checks";
import { bearer, secretMatches } from "@/lib/monitor/crypto";

export const maxDuration = 300;

/** Called every 30 minutes by .github/workflows/monitor.yml. The reply holds counts only: workflow logs are public. */
export async function POST(request: Request) {
  if (!secretMatches(bearer(request), process.env.MONITOR_CHECK_KEY)) return new Response("Not found", { status: 404 });
  try {
    return Response.json({ checked: (await runChecks()).checked });
  } catch (error) {
    console.error("[monitor] checks failed", error instanceof Error ? error.message : error);
    return Response.json({ error: "The checks could not run" }, { status: 500 });
  }
}
