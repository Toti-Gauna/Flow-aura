"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";

import { type Locale, localizePath } from "@/lib/i18n/locales";
import { ROUTE_TRANSITION_TYPE } from "@/lib/motion/tokens";

import { useLocale } from "./locale-provider";

export type LinkProps = ComponentProps<typeof NextLink> & {
  /** Idioma de destino (por defecto, el activo): así se arma el selector de idioma. */
  targetLocale?: Locale;
};

const ROUTE_TYPES = [ROUTE_TRANSITION_TYPE];

/**
 * `next/link` con las rutas internas en el idioma activo. Marca la navegación con el tipo
 * `route` para la transición entre pantallas (`RouteTransition`, docs/MOTION.md).
 */
export function Link({ href, targetLocale, transitionTypes = ROUTE_TYPES, ...props }: LinkProps) {
  const locale = useLocale();
  const target = typeof href === "string" ? localizePath(href, targetLocale ?? locale) : href;
  return <NextLink href={target} transitionTypes={transitionTypes} {...props} />;
}

export default Link;
