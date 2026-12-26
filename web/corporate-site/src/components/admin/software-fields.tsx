import { control, FieldRow } from "@/components/admin/ui";
import { KINDS, type Software } from "@/lib/monitor/data";

export const KindOptions = () => Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>);

export function SoftwareFields({ software }: { software?: Software }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FieldRow label="Name" name="name"><input id="name" name="name" required maxLength={80} defaultValue={software?.name} className={control} /></FieldRow>
      <FieldRow label="Type" name="kind"><select id="kind" name="kind" defaultValue={software?.kind ?? "product"} className={control}><KindOptions /></select></FieldRow>
      <FieldRow label="Address to check (optional)" name="url"><input id="url" name="url" type="url" inputMode="url" placeholder="https://" defaultValue={software?.url ?? ""} className={control} /></FieldRow>
      <FieldRow label="GitHub repository with installers (optional)" name="repo"><input id="repo" name="repo" placeholder="owner/name" autoCapitalize="none" defaultValue={software?.githubRepo ?? ""} className={control} /></FieldRow>
    </div>
  );
}
