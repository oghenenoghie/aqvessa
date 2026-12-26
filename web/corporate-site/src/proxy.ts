import { NextResponse, type NextRequest } from "next/server";
import { INSTALLERS } from "@/content/installers";
import { refusal } from "@/lib/monitor/installers";

/** An installer that is turned off must not be reachable by its direct address either. */
export async function proxy(request: NextRequest) {
  let path = request.nextUrl.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    return NextResponse.next();
  }
  const installer = INSTALLERS.find((i) => i.href === path);
  return (installer && (await refusal(installer.slug, request))) || NextResponse.next();
}

export const config = { matcher: "/products/offline-cbt/:file+" };
