import type { Metadata, Viewport } from "next";
import { Suspense } from "react";

import { AccountSync } from "@/components/accounts/account-sync";
import { GamificationBoot } from "@/components/gamification/gamification-boot";
import { UIProvider } from "@/components/ui/provider";
import { introBootScript } from "@/lib/brand/intro";
import { deviceBootScript } from "@/lib/device/boot";
import { fontDisplay, fontSans } from "@/lib/fonts";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Aura",
    template: "%s · Aura",
  },
  description:
    "Aura: streaming premium con TV en vivo y contenido on demand, para mobile, desktop y TV.",
};

export const viewport: Viewport = {
  themeColor: "#07070b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // El script de arranque cambia data-device / data-capability antes de hidratar.
    <html
      lang="es-AR"
      data-device="desktop"
      data-capability="high"
      className={`${fontSans.variable} ${fontDisplay.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Plataforma y capacidad antes del primer pintado: cada layout sale bien de entrada. */}
        <script dangerouslySetInnerHTML={{ __html: deviceBootScript() }} />
        {/* Si corre la intro de marca (data-intro), sin que se vea un cuadro de más. */}
        <script dangerouslySetInnerHTML={{ __html: introBootScript() }} />
      </head>
      <body>
        <a
          href="#main"
          className="fixed top-3 left-3 z-[10000] -translate-y-20 rounded-md bg-surface-2 px-4 py-2 text-text-primary focus:translate-y-0"
        >
          Saltar al contenido
        </a>
        <UIProvider>{children}</UIProvider>
        <AccountSync />
        <Suspense fallback={null}>
          <GamificationBoot />
        </Suspense>
      </body>
    </html>
  );
}
