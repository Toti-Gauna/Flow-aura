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
 * Luz ambiente: malla de halos del aura activa (dos arriba, uno tenue abajo). Una sola capa
 * fija detrás del contenido; el fundido de la re-tinción la anima sin repintar el resto.
 */
function AuraAmbient() {
  return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 aura-mesh" />;
}
