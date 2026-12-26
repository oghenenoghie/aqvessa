import { after, NextResponse } from "next/server";
import { OFFLINE_CBT } from "@/content/offline-cbt";
import { databaseConfigured, db } from "@/lib/monitor/db";

type Context = { params: Promise<{ file: string }> };

async function send({ params }: Context, count: boolean) {
  const { file } = await params;
  const app = OFFLINE_CBT.apps.find((a) => a.download.slug === file);
  if (!app) return new Response("Not found", { status: 404 });
  if (count && databaseConfigured()) {
    // Runs once the visitor has their answer, so a slow or missing database never blocks a download.
    after(async () => {
      try {
        await db()`insert into downloads (file, version, day, count) values (${app.download.slug}, ${OFFLINE_CBT.version}, current_date, 1)
          on conflict (file, version, day) do update set count = downloads.count + 1`;
      } catch (error) {
        console.error("[monitor] download not counted", error instanceof Error ? error.message : error);
      }
    });
  }
  return new NextResponse(null, { status: 307, headers: { Location: app.download.href, "Cache-Control": "no-store" } });
}

export const GET = (_request: Request, context: Context) => send(context, true);
export const HEAD = (_request: Request, context: Context) => send(context, false);
