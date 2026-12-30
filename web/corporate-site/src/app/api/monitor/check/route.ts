import { runChecks } from "@/lib/monitor/checks";
import { bearer } from "@/lib/monitor/crypto";
import { databaseConfigured, schemaReady } from "@/lib/monitor/db";
import { fromWorkflow } from "@/lib/monitor/workflow-token";

export const maxDuration = 300;

/** Called every 30 minutes by .github/workflows/monitor.yml. The reply holds counts only: workflow logs are public. */
export async function POST(request: Request) {
  if (!(await fromWorkflow("monitor.yml", bearer(request)))) return new Response("Not found", { status: 404 });
  // Not a failure: the owner has not finished the set-up, and the workflow should stay quiet until then.
  if (!databaseConfigured()) return Response.json({ checked: 0, note: "The dashboard is not set up yet" });
  try {
    if (!(await schemaReady())) return Response.json({ checked: 0, note: "The dashboard is not set up yet" });
    return Response.json({ checked: (await runChecks()).checked });
  } catch (error) {
    console.error("[monitor] checks failed", error instanceof Error ? error.message : error);
    return Response.json({ error: "The checks could not run" }, { status: 500 });
  }
}
