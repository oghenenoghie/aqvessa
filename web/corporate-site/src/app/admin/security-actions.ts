"use server";

import { revalidatePath } from "next/cache";
import type { Result } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/monitor/auth";
import { db } from "@/lib/monitor/db";
import { fail, recordId, text } from "@/lib/monitor/forms";

export async function dismissFinding(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = recordId(form);
  const reason = text(form, "reason", 200);
  if (!id) return fail("Reload the page and try again.");
  if (!reason) return fail("Say why, so that you can check it later.");
  await db()`update findings set dismissed_at = now(), dismissed_reason = ${reason} where id = ${id}`;
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Dismissed." };
}
