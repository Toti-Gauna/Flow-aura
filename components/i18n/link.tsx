"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";

import { type Locale, localizePath } from "@/lib/i18n/locales";

import { useLocale } from "./locale-provider";

export type LinkProps = ComponentProps<typeof NextLink> & {
  /** Idioma de destino (por defecto, el activo): así se arma el selector de idioma. */
  targetLocale?: Locale;
};

/** `next/link` con las rutas internas en el idioma activo. */
export function Link({ href, targetLocale, ...props }: LinkProps) {
  const locale = useLocale();
  const target = typeof href === "string" ? localizePath(href, targetLocale ?? locale) : href;
  return <NextLink href={target} {...props} />;
}

export default Link;
