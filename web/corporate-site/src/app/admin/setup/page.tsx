import { notFound } from "next/navigation";
import { connection } from "next/server";
import { setUp } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Gate } from "@/components/admin/gate";
import { control, FieldRow } from "@/components/admin/ui";

/** Exists only while MONITOR_SETUP_KEY is set. Used to create the first account, or to choose a new password. */
export default async function SetupPage() {
  await connection();
  if (!process.env.MONITOR_SETUP_KEY) notFound();
  return (
    <Gate title="Set up the dashboard">
      <p className="type-body-sm text-ink-muted">Choose the email and password you will sign in with. Afterwards, remove MONITOR_SETUP_KEY in Vercel to close this page.</p>
      <ActionForm action={setUp} submit="Create account" pending="Setting up" variant="primary">
        <FieldRow label="Setup key" name="key"><input id="key" name="key" type="password" autoComplete="off" required className={control} /></FieldRow>
        <FieldRow label="Email" name="email"><input id="email" name="email" type="email" autoComplete="username" required className={control} /></FieldRow>
        <FieldRow label="New password, 12 characters or more" name="password"><input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required className={control} /></FieldRow>
      </ActionForm>
    </Gate>
  );
}
