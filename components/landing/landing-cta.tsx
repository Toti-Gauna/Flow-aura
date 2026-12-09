"use client";

import { ArrowRight } from "lucide-react";

import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

/** Cierre de la landing: una sola acción, sobre un brillo del aura. */
export function LandingCta() {
  return (
    <section
      aria-labelledby="cta"
      className="relative isolate mx-(--page-inset) flex flex-col items-start gap-5 overflow-hidden rounded-3xl p-8 ring-1 ring-white/10 sm:p-12 tv:mx-(--safe-x)"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(80%_120%_at_0%_100%,rgb(0_221_179/0.35),transparent_60%),radial-gradient(70%_100%_at_100%_0%,rgb(124_92_255/0.3),transparent_60%)]"
      />
      <h2 id="cta" className="max-w-xl font-display text-headline font-semibold text-balance">
        Elegí quién mira y arrancá.
      </h2>
      <FocusableLink
        href="/perfiles"
        focusKey="landing:cta"
        className={cn(
          buttonVariants({ variant: "primary", size: "lg" }),
          "data-[focused=true]:shadow-glow-lg",
        )}
      >
        Elegir perfil
        <ArrowRight aria-hidden />
      </FocusableLink>
    </section>
  );
}
