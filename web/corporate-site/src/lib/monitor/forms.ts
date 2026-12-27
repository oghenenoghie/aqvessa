import type { Result } from "@/app/admin/actions";

/** Reading what a dashboard form sent. Every value is trimmed, limited in length and checked against what is allowed. */

export const fail = (message: string): Result => ({ ok: false, message });
export const text = (form: FormData, name: string, max = 200) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
};
export const oneOf = <T extends string>(value: string, allowed: readonly T[]): T | null => allowed.find((a) => a === value) ?? null;
export const recordId = (form: FormData, name = "id") => (/^\d{1,18}$/.test(text(form, name)) ? text(form, name) : null);
