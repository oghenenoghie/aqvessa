import { after } from "next/server";
import { INSTALLERS } from "@/content/installers";
import { databaseConfigured, db } from "@/lib/monitor/db";
import { refusal } from "@/lib/monitor/installers";

type Context = { params: Promise<{ file: string }> };

async function send(request: Request, { params }: Context, count: boolean) {
  const { file } = await params;
  const installer = INSTALLERS.find((i) => i.slug === file);
  if (!installer) return new Response("Not found", { status: 404 });
  const refused = await refusal(installer.slug, request);
  if (refused) return refused;
  if (count && databaseConfigured()) {
    // Runs once the visitor has their answer, so counting never slows a download.
    after(async () => {
      try {
        await db()`insert into downloads (file, version, day, count) values (${installer.slug}, ${installer.version}, current_date, 1)
          on conflict (file, version, day) do update set count = downloads.count + 1`;
      } catch (error) {
        console.error("[monitor] download not counted", error instanceof Error ? error.message : error);
      }
    });
  }
  return new Response(null, { status: 307, headers: { Location: installer.href, "Cache-Control": "no-store" } });
}

export const GET = (request: Request, context: Context) => send(request, context, true);
export const HEAD = (request: Request, context: Context) => send(request, context, false);
