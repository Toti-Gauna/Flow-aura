"use client";

import type { ReactNode } from "react";

import { AuraLogo } from "@/components/brand/aura-logo";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { Link } from "@/components/i18n/link";
import { useCopy } from "@/components/i18n/locale-provider";
import { SoundToggle } from "@/components/sound/sound-toggle";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: { home: "Flow Aura, inicio", tagline: "Tu streaming, con aura propia" },
  en: { home: "Flow Aura, home", tagline: "Your streaming, with an aura of its own" },
});

/**
 * Luz de sala de cine detrás de las pantallas de cuenta: un haz que baja desde arriba y dos
 * halos del aura que derivan despacio. Todo son degradés (capas de
 * fondo, sin sombras ni blur) y solo se anima `transform`; en `lite` y con movimiento
 * reducido queda quieta.
 */
function AmbientLight() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Haz de proyector. */}
      <div className="absolute top-0 left-1/2 h-[70vh] w-[min(120vw,90rem)] [transform:translateX(-50%)] bg-[conic-gradient(from_180deg_at_50%_0%,transparent_38%,color-mix(in_oklab,var(--aura-1)_16%,transparent)_47%,rgb(255_255_255/0.07)_50%,color-mix(in_oklab,var(--aura-2)_14%,transparent)_53%,transparent_62%)] [mask-image:linear-gradient(to_bottom,#000,transparent_92%)]" />
      {/* Halos que derivan. */}
      <div className="absolute -top-[18vmax] -left-[12vmax] size-[64vmax] aura-light opacity-70 motion-safe:animate-orb-float lite:animate-none" />
      <div className="absolute -right-[16vmax] -bottom-[24vmax] size-[70vmax] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--aura-3)_30%,transparent),transparent)] opacity-80 motion-safe:animate-orb-float motion-safe:[animation-delay:-3s] motion-safe:[animation-duration:9s] lite:animate-none" />
      {/* Viñeta: los bordes se funden con el lienzo. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_45%,var(--color-bg)_100%)]" />
    </div>
  );
}

/**
 * Pantallas de cuenta (ingresar, crear cuenta, activar): la entrada a Flow Aura. La marca
 * arriba, una tarjeta de vidrio con el contenido sobre la luz del aura y, al costado en
 * pantallas anchas, una segunda columna opcional. `footer` suma accesos debajo de la tarjeta
 * (seguir sin cuenta, conocer el producto).
 */
export function AuthShell({
  title,
  description,
  children,
  aside,
  footer,
  wide = false,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
  /** Contenido ancho (la activación en TV, con el QR al costado). */
  wide?: boolean;
}) {
  const t = useCopy(copy);
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-8 overflow-hidden px-(--page-inset) py-10 tv:gap-0 tv:py-(--safe-y)">
      <AmbientLight />
      <div className="flex flex-col items-center gap-3 motion-safe:animate-fade-up tv:hidden">
        <Link href="/" className="rounded-full" aria-label={t.home}>
          <AuraLogo title="" animated className="h-11 w-auto sm:h-14" />
        </Link>
        <p className="text-center eyebrow">{t.tagline}</p>
      </div>
      <div
        className={cn(
          "flex w-full max-w-md flex-col gap-6 motion-safe:animate-fade-up motion-safe:[animation-delay:80ms]",
          aside && "lg:max-w-5xl lg:flex-row lg:items-start lg:gap-6",
          wide && "tv:max-w-[1400px]",
        )}
      >
        <section
          className={cn(
            "relative flex w-full flex-col gap-6 lg:max-w-md",
            // El contenido ancho (activación en TV) ya trae su propio panel de vidrio.
            wide ? "tv:max-w-none" : "glass rounded-xl p-6 sm:p-8 tv:max-w-[38rem] tv:p-10",
          )}
        >
          {/* Luz detrás de la tarjeta: la despega del lienzo sin una sombra. */}
          {!wide && (
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-x-16 -inset-y-12 -z-10 aura-light opacity-60"
            />
          )}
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
      {footer && (
        <div className="motion-safe:animate-fade-up motion-safe:[animation-delay:160ms] tv:mt-8">
          {footer}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-4 text-caption text-text-secondary tv:mt-8">
        <LanguageSwitch focusKey="auth:language" />
        <SoundToggle focusKey="auth:sound" className="tv:hidden" />
      </div>
    </div>
  );
}
