import { OFFLINE_CBT } from "@/content/offline-cbt";

/** Every installer this website offers. The owner turns each one on or off in the dashboard. */
export const INSTALLERS: readonly { slug: string; name: string; version: string; href: string }[] = [
  ...OFFLINE_CBT.apps.map((app) => ({ slug: app.download.slug, name: `Offline CBT, ${app.name}`, version: OFFLINE_CBT.version, href: app.download.href })),
  {
    slug: "cbt-trust-root",
    name: "CBT trust-root utility",
    version: "latest",
    href: "https://github.com/oghenenoghie/cbt/releases/latest/download/CBT-Offline-Trust-Root-Setup.exe",
  },
];
