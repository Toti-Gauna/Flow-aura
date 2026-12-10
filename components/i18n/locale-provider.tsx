"use client";

import { createContext, type ReactNode, use } from "react";

import type { Copy } from "@/lib/i18n/copy";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** El layout raíz publica el idioma de la ruta (`/en/...` o sin prefijo). */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return use(LocaleContext);
}

/** Los textos de un componente en el idioma activo. */
export function useCopy<T>(copy: Copy<T>): T {
  return copy[use(LocaleContext)];
}
