"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { usePathname } from "@/components/i18n/navigation";
import { cn } from "@/lib/utils/cn";

import { attachTintScope, resetAura } from "./tint-store";

/**
 * Subárbol que se re-tiñe con el aura del contenido. Dibuja de fondo la luz ambiente de la
 * página (gradientes del aura activa) y vuelve al aura de marca al cambiar de pantalla.
 */
export function AuraScope({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    attachTintScope(ref.current);
    return () => attachTintScope(null);
  }, []);

  useEffect(() => {
    resetAura();
  }, [pathname]);

  return (
    <div ref={ref} data-aura-scope="" className={cn("relative isolate", className)}>
      <AuraAmbient />
      {children}
    </div>
  );
}

/**
 * Luz ambiente: dos halos del aura activa arriba y uno tenue abajo. Fijo detrás del
 * contenido; el fundido de la re-tinción lo anima sin repintar el resto.
 */
function AuraAmbient() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-1/3 -left-1/4 h-[90vh] w-[80vw] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--aura-1)_22%,transparent),transparent)]" />
      <div className="absolute -top-1/4 -right-1/4 h-[80vh] w-[70vw] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--aura-2)_16%,transparent),transparent)]" />
      <div className="absolute -bottom-1/3 left-1/4 h-[70vh] w-[70vw] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--aura-3)_10%,transparent),transparent)]" />
    </div>
  );
}
