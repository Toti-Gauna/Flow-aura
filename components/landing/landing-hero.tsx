"use client";

import { ArrowRight, Radio } from "lucide-react";
import { lazy, Suspense, useRef, useState } from "react";

import { AuraLogo } from "@/components/brand/aura-logo";
import { useCopy } from "@/components/i18n/locale-provider";
import { SceneBoundary, useInView, useSceneMode } from "@/components/three";
import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { PosterWall } from "./poster-wall";

const PosterTunnel = lazy(() => import("@/components/three/poster-tunnel"));

export interface LandingHeroProps {
  posters: readonly string[];
  tints: readonly string[];
}

/**
 * Portada: el túnel 3D de pósters (o la pared 2D inclinada) detrás del logo, la promesa y
 * las dos entradas. La pared 2D es el primer pintado; la escena 3D aparece encima al cargar.
 */
const copy = defineCopy({
  es: {
    tagline: "Tu streaming, con aura propia.",
    pitch:
      "Películas, series y TV en vivo en la tele, la compu y el celular. Cada título tiñe la pantalla con sus colores, y lo manejás con el control, el teclado o las manos.",
    start: "Empezar a ver",
    live: "TV en vivo",
  },
  en: {
    tagline: "Your streaming, with an aura of its own.",
    pitch:
      "Movies, series and live TV on your TV, computer and phone. Every title tints the screen with its colors, and you drive it with the remote, the keyboard or your hands.",
    start: "Start watching",
    live: "Live TV",
  },
});

export function LandingHero({ posters, tints }: LandingHeroProps) {
  const mode = useSceneMode("key");
  const t = useCopy(copy);
  const section = useRef<HTMLElement>(null);
  const visible = useInView(section);
  const [ready, setReady] = useState(false);
  const show3d = mode === "3d";

  return (
    <section
      ref={section}
      data-scene={show3d && ready ? "3d" : "2d"}
      className="relative isolate flex min-h-dvh flex-col justify-end overflow-hidden px-(--page-inset) pt-28 pb-16 tv:pb-(--safe-y)"
    >
      <PosterWall
        posters={posters}
        className={cn("-z-20 transition-opacity duration-1000", show3d && ready && "opacity-0")}
      />
      {show3d && (
        <div
          className={cn(
            "absolute inset-0 -z-20 transition-opacity duration-1000",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          <SceneBoundary onError={() => setReady(false)}>
            <Suspense fallback={null}>
              <PosterTunnel
                posters={posters}
                tints={tints}
                paused={!visible}
                onReady={() => setReady(true)}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
      {/* Viñeta: el texto siempre se lee, y el túnel se funde con la página. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(120%_85%_at_55%_40%,transparent_35%,rgb(7_7_11/0.5)_72%,var(--color-bg)_100%)]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-3/5 bg-linear-to-t from-bg via-bg/75 to-transparent"
      />
      <div
        aria-hidden
        className="absolute -bottom-1/3 left-1/2 -z-10 aspect-square w-[80vw] [transform:translateX(-50%)] rounded-full bg-[radial-gradient(closest-side,rgb(0_221_179/0.28),transparent)] blur-3xl lite:blur-none"
      />

      <div className="flex max-w-3xl flex-col gap-6 motion-safe:animate-fade-up">
        <h1>
          <AuraLogo
            title="Aura"
            className="h-20 w-auto drop-shadow-[0_0_40px_rgb(0_221_179/0.35)] sm:h-28 tv:h-32"
          />
        </h1>
        <p className="font-display text-headline font-semibold text-balance tv:text-display">
          {t.tagline}
        </p>
        <p className="max-w-xl text-lead text-text-primary/80">{t.pitch}</p>
        <div className="flex flex-wrap gap-3">
          <FocusableLink
            href="/perfiles"
            focusKey="landing:start"
            initialFocus
            className={cn(
              buttonVariants({ variant: "primary", size: "lg" }),
              "data-[focused=true]:shadow-glow-lg",
            )}
          >
            {t.start}
            <ArrowRight aria-hidden />
          </FocusableLink>
          <FocusableLink
            href="/live"
            focusKey="landing:live"
            className={cn(
              buttonVariants({ variant: "secondary", size: "lg" }),
              "data-[focused=true]:shadow-glow-md",
            )}
          >
            <Radio aria-hidden />
            {t.live}
          </FocusableLink>
        </div>
      </div>
    </section>
  );
}
