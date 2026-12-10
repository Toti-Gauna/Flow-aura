"use client";

import { RefreshCw } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { buttonVariants } from "@/components/ui/button";
import { pick } from "@/lib/i18n/copy";

/**
 * Vuelve a pedir la página: si volvió la conexión, abre lo que se quería ver. Es un link a la
 * misma dirección porque la página "Sin conexión" puede llegar sin su JavaScript (el service
 * worker la sirve en cualquier ruta que no estaba guardada); hidratada, recarga conservando la
 * búsqueda de la URL.
 */
export function RetryButton() {
  const label = pick(useLocale(), { es: "Reintentar", en: "Try again" });
  return (
    <a
      href="?"
      onClick={(event) => {
        event.preventDefault();
        window.location.reload();
      }}
      className={buttonVariants()}
    >
      <RefreshCw aria-hidden />
      {label}
    </a>
  );
}
