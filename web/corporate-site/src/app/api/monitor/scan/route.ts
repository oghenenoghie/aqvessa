import { bearer } from "@/lib/monitor/crypto";
import { databaseConfigured, schemaReady, securityReady } from "@/lib/monitor/db";
import { readReport } from "@/lib/monitor/findings";
import { finishScan, saveReport, scanTargets } from "@/lib/monitor/security";
import { saveUpdates } from "@/lib/monitor/updates";
import { fromWorkflow } from "@/lib/monitor/workflow-token";

export const maxDuration = 300;

/** Called daily by .github/workflows/security.yml: GET lists what to scan, POST takes one system's results, PUT sends the alerts. */
async function handle(request: Request, work: () => Promise<unknown>) {
  if (!(await fromWorkflow("security.yml", bearer(request)))) return new Response("Not found", { status: 404 });
  try {
    if (!databaseConfigured() || !(await schemaReady()) || !(await securityReady())) return Response.json({ targets: [], note: "Security monitoring is not set up yet" });
    return Response.json(await work());
  } catch (error) {
    console.error("[security]", error instanceof Error ? error.message : error);
    return Response.json({ error: "That did not work" }, { status: 500 });
  }
}

export const GET = (request: Request) => handle(request, async () => ({ targets: await scanTargets() }));

export const POST = (request: Request) =>
  handle(request, async () => {
    const report = readReport(await request.json());
    if (!report) throw new Error("A report was out of shape");
    await saveReport(report.softwareId, report.results);
    if (report.updates) await saveUpdates(report.softwareId, report.updates);
    return { saved: true };
  });

export const PUT = (request: Request) => handle(request, finishScan);
