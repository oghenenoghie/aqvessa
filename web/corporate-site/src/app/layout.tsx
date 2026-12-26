import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IconSprite } from "@/components/icons";
import { SITE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: technology and software engineering`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  verification: { google: "RTjMzl1aGpbuCn3-YpavWwliZiJKSQrwIECxU-WPPW4" },
};

export const viewport: Viewport = {
  themeColor: "#101318",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG">
      <body>
        <IconSprite />
        {children}
      </body>
    </html>
  );
}
