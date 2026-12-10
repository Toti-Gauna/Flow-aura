"use client";

import { useEffect, type ReactNode } from "react";

import { usePathname, useRouter } from "@/components/i18n/navigation";
import { remoteAction, useDeviceTier } from "@/lib/device";
import { isTextInput, TIZEN_KEYS } from "@/lib/device/keys";

import { SpatialNavigation, setFocus, setSpatialNavigationActive } from "./spatial";

/** Clave de foco de cada ítem de la navegación principal. */
export const navFocusKey = (href: string) => `nav:${href}`;

/** Quita la barra final (el sitio estático usa trailingSlash). */
export function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

type TizenWindow = Window & {
  tizen?: { tvinputdevice?: { registerKeyBatch?: (keys: readonly string[]) => void } };
};

/** Tizen solo entrega media, canales y colores a la app si se registran. */
function registerTizenKeys(): void {
  try {
    (window as TizenWindow).tizen?.tvinputdevice?.registerKeyBatch?.(TIZEN_KEYS);
  } catch {
    // Teclas no soportadas por ese modelo: el resto sigue funcionando.
  }
}

export interface FocusRootProps {
  children: ReactNode;
  /** Secciones de primer nivel (las de la navegación principal). */
  sections: readonly string[];
  /** Sección de inicio: Back no sale de acá. */
  home: string;
  /** Hay menú lateral: Back en una sección lo enfoca antes de ir a Inicio. */
  menu?: boolean;
}

/**
 * Raíz de navegación por foco. En TV activa la navegación espacial (Norigin) y maneja Back:
 * en una pantalla interna vuelve atrás; en una sección, primero lleva el foco al menú y
 * después a Inicio. Fuera de TV no hace nada: mouse, touch y Tab funcionan como siempre.
 */
export function FocusRoot({ children, sections, home, menu = true }: FocusRootProps) {
  const tv = useDeviceTier() === "tv";
  const router = useRouter();
  const pathname = normalizePath(usePathname());

  useEffect(() => {
    setSpatialNavigationActive(tv);
    if (tv) registerTizenKeys();
    return () => setSpatialNavigationActive(false);
  }, [tv]);

  useEffect(() => {
    if (!tv) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || remoteAction(event) !== "back") return;
      if (event.key === "Backspace" && isTextInput(event.target)) return;
      // Los diálogos (Radix) cierran con Escape por su cuenta.
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();

      if (!sections.includes(pathname)) {
        if (window.history.length > 1) router.back();
        else router.push(home);
        return;
      }
      if (menu && !SpatialNavigation.getCurrentFocusKey()?.startsWith("nav:")) {
        void setFocus(navFocusKey(pathname));
        return;
      }
      if (pathname !== home) router.push(home);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tv, pathname, router, sections, home, menu]);

  return children;
}
