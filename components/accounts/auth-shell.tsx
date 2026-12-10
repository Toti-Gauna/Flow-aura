"use client";

import type { ReactNode } from "react";

import { LanguageSwitch } from "@/components/i18n/language-switch";
import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { Brand } from "@/components/navigation/brand";
import { cn } from "@/lib/utils/cn";

/**
 * Pantallas de cuenta (ingresar, crear cuenta, activar): marca arriba, un panel de vidrio con
 * el contenido y, al costado en pantallas anchas, una segunda columna opcional.
 */
export function AuthShell({
  title,
  description,
  children,
  aside,
  wide = false,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  /** Contenido ancho (la activación en TV, con el QR al costado). */
  wide?: boolean;
}) {
  const locale = useLocale();
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center gap-10 overflow-hidden px-(--page-inset) py-10 tv:justify-center tv:gap-0 tv:py-(--safe-y)">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(70%_55%_at_50%_0%,rgb(0_221_179/0.16),transparent_70%),radial-gradient(50%_45%_at_85%_100%,rgb(123_92_255/0.14),transparent_70%)]"
      />
      <Link
        href="/"
        className="rounded-md text-title tv:hidden"
        aria-label={locale === "en" ? "Aura, home page" : "Aura, portada"}
      >
        <Brand />
      </Link>
      <div
        className={cn(
          "flex w-full max-w-md flex-col gap-8",
          aside && "lg:max-w-5xl lg:flex-row lg:items-start lg:gap-14",
          wide && "tv:max-w-[1400px]",
        )}
      >
        <section
          className={cn(
            "flex w-full flex-col gap-6 lg:max-w-md",
            wide ? "tv:max-w-none" : "tv:max-w-[38rem]",
          )}
        >
          <header className="flex flex-col gap-2">
            <h1 className="font-display text-headline font-semibold text-balance">{title}</h1>
            {description && (
              <p className="text-body text-text-secondary tv:text-lead">{description}</p>
            )}
          </header>
          {children}
        </section>
        {aside}
      </div>
      <LanguageSwitch
        focusKey="auth:language"
        className="text-caption text-text-secondary tv:mt-8"
      />
    </div>
  );
}
