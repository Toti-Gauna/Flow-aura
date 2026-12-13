import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountSync } from "@/components/accounts/account-sync";
import { AuraIntro } from "@/components/brand/aura-intro";
import { GamificationBoot } from "@/components/gamification/gamification-boot";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { PwaRoot } from "@/components/pwa/pwa-root";
import { SoundProvider } from "@/components/sound/sound-provider";
import { UIProvider } from "@/components/ui/provider";
import { introBootScript } from "@/lib/brand/intro";
import { deviceBootScript } from "@/lib/device/boot";
import { fontDisplay, fontSans } from "@/lib/fonts";
import { localeBootScript } from "@/lib/i18n/boot";
import { defineCopy } from "@/lib/i18n/copy";
import { isLocale, LOCALE_TAGS, LOCALES } from "@/lib/i18n/locales";
import { installBootScript } from "@/lib/pwa/install-boot";
import { MANIFEST_URL } from "@/lib/pwa/manifest";

import "../globals.css";

const copy = defineCopy({
  es: {
    description:
      "Aura: streaming premium con TV en vivo y contenido on demand, para mobile, desktop y TV.",
    skip: "Saltar al contenido",
  },
  en: {
    description:
      "Aura: premium streaming with live TV and on-demand content, for mobile, desktop and TV.",
    skip: "Skip to content",
  },
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const locale = isLocale(lang) ? lang : "es";
  return {
    title: { default: "Flow Aura", template: "%s · Flow Aura" },
    description: copy[locale].description,
    manifest: MANIFEST_URL,
  };
}

export const viewport: Viewport = {
  themeColor: "#07070b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = copy[lang];
  return (
    // El script de arranque cambia data-device / data-capability antes de hidratar.
    <html
      lang={LOCALE_TAGS[lang]}
      data-device="desktop"
      data-capability="high"
      className={`${fontSans.variable} ${fontDisplay.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Primera visita: el idioma del navegador, antes de pintar nada. */}
        <script dangerouslySetInnerHTML={{ __html: localeBootScript(lang) }} />
        {/* Plataforma y capacidad antes del primer pintado: cada layout sale bien de entrada. */}
        <script dangerouslySetInnerHTML={{ __html: deviceBootScript() }} />
        {/* Qué intro de marca corre (data-intro), sin que se vea un cuadro de más. */}
        <script dangerouslySetInnerHTML={{ __html: introBootScript() }} />
        {/* La invitación a instalar puede llegar antes de que la app cargue: se guarda. */}
        <script dangerouslySetInnerHTML={{ __html: installBootScript() }} />
      </head>
      <body>
        <a
          href="#main"
          className="fixed top-3 left-3 z-[10000] [transform:translateY(-5rem)] rounded-md bg-surface-2 px-4 py-2 text-text-primary focus:[transform:none]"
        >
          {t.skip}
        </a>
        <LocaleProvider locale={lang}>
          <UIProvider>
            {/* Pantalla de carga de marca: en cada carga completa, sobre cualquier pantalla. */}
            <AuraIntro />
            {children}
            <PwaRoot />
          </UIProvider>
          {/* Sonidos de la interfaz: foco, selección y Back, cableados en un solo lugar. */}
          <SoundProvider />
          <AccountSync />
          <Suspense fallback={null}>
            <GamificationBoot />
          </Suspense>
        </LocaleProvider>
      </body>
    </html>
  );
}
