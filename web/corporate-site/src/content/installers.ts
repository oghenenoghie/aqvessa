import { OFFLINE_CBT } from "@/content/offline-cbt";

export type Installer = {
  slug: string;
  name: string;
  version: string;
  href: string;
  /** Where a visitor is sent while it is off. The downloads page here unless set. */
  offPage?: string;
  /** Stays off until the owner turns it on. Without this, an installer starts as on. */
  startsOff?: boolean;
};

const PLUTUS_RELEASE = "https://github.com/oghenenoghie/desktop_plutus_hr-frontend/releases/latest/download";
/** Offered on the Plutus website, whose buttons read /api/downloads and link to /download/<slug> here. */
const plutus = (slug: string, system: string, file: string): Installer => ({
  slug,
  name: `Plutus Desktop, ${system}`,
  version: "latest",
  href: `${PLUTUS_RELEASE}/${file}`,
  offPage: "https://www.plutusbiztech.com/editions",
  startsOff: true,
});

/** Every installer the dashboard controls. The owner turns each one on or off there. */
export const INSTALLERS: readonly Installer[] = [
  ...OFFLINE_CBT.apps.map((app) => ({ slug: app.download.slug, name: `Offline CBT, ${app.name}`, version: OFFLINE_CBT.version, href: app.download.href })),
  {
    slug: "cbt-trust-root",
    name: "CBT trust-root utility",
    version: "latest",
    href: "https://github.com/oghenenoghie/cbt/releases/latest/download/CBT-Offline-Trust-Root-Setup.exe",
  },
  plutus("plutus-windows", "Windows", "Plutus-Technologies-Setup.exe"),
  plutus("plutus-mac", "macOS", "Plutus-Technologies-mac.dmg"),
  plutus("plutus-linux", "Linux", "Plutus-Technologies-linux.AppImage"),
];
