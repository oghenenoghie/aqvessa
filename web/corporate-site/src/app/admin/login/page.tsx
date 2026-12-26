import { connection } from "next/server";
import { signIn } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Gate } from "@/components/admin/gate";
import { control, Empty, FieldRow } from "@/components/admin/ui";
import { databaseConfigured } from "@/lib/monitor/db";

export default async function LoginPage() {
  await connection();
  return (
    <Gate title="Sign in to the dashboard">
      {databaseConfigured() ? (
        <ActionForm action={signIn} submit="Sign in" pending="Signing in" variant="primary">
          <FieldRow label="Email" name="email"><input id="email" name="email" type="email" autoComplete="username" required className={control} /></FieldRow>
          <FieldRow label="Password" name="password"><input id="password" name="password" type="password" autoComplete="current-password" required className={control} /></FieldRow>
        </ActionForm>
      ) : (
        <Empty>The dashboard is not set up yet.</Empty>
      )}
    </Gate>
  );
}
