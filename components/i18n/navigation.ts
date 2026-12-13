"use client";

import {
  usePathname as useNextPathname,
  useRouter as useNextRouter,
  useSearchParams,
} from "next/navigation";
import { useMemo } from "react";

import { localizePath, stripLocale } from "@/lib/i18n/locales";
import { ROUTE_TRANSITION_TYPE } from "@/lib/motion/tokens";

import { useLocale } from "./locale-provider";

export { useSearchParams };

type NextRouter = ReturnType<typeof useNextRouter>;

const ROUTE_TYPES = [ROUTE_TRANSITION_TYPE];

/**
 * El router de Next, pero las rutas internas van al idioma activo: `push("/home")` abre
 * `/en/home` en inglés. Para cambiar de idioma, `useLocaleSwitch`.
 */
export function useRouter(): NextRouter {
  const router = useNextRouter();
  const locale = useLocale();
  return useMemo(
    () => ({
      ...router,
      // El tipo `route` anima el cambio de pantalla (`RouteTransition`, docs/MOTION.md).
      push: (href, options) =>
        router.push(localizePath(href, locale), { transitionTypes: ROUTE_TYPES, ...options }),
      replace: (href, options) =>
        router.replace(localizePath(href, locale), { transitionTypes: ROUTE_TYPES, ...options }),
      prefetch: (href, options) => router.prefetch(localizePath(href, locale), options),
    }),
    [router, locale],
  );
}

/** La ruta actual sin el prefijo de idioma (`/en/home` → `/home`), igual en los dos idiomas. */
export function usePathname(): string {
  return stripLocale(useNextPathname());
}
