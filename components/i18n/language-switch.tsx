"use client";

import { Languages } from "lucide-react";
import { useRouter as useNextRouter } from "next/navigation";
import { type MouseEvent, useSyncExternalStore } from "react";

import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import {
  LOCALE_NAMES,
  LOCALE_STORAGE_KEY,
  LOCALE_TAGS,
  LOCALES,
  type Locale,
  localizePath,
} from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

import { useLocale } from "./locale-provider";
import { usePathname } from "./navigation";

const subscribeSearch = () => () => undefined;
const readSearch = () => window.location.search;

/** Recuerda la elección: la detección del idioma del navegador ya no vuelve a correr. */
function remember(locale: Locale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Sin almacenamiento (modo privado estricto): el link igual cambia de idioma.
  }
}

/**
 * Links a la misma pantalla en el otro idioma (con su query). `variant="pill"` es el botón
 * de "Mi cuenta"; `inline`, el link del pie y de la landing.
 */
export function LanguageSwitch({
  variant = "inline",
  focusKey,
  className,
}: {
  variant?: "inline" | "pill";
  focusKey?: string;
  className?: string;
}) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useNextRouter();
  const search = useSyncExternalStore(subscribeSearch, readSearch, () => "");
  const others = LOCALES.filter((option) => option !== locale);
  // La búsqueda cambia la query sin navegar: al tocar, se toma la de ese momento.
  const go = (event: MouseEvent, option: Locale) => {
    remember(option);
    const current = window.location.search;
    if (current === search) return;
    event.preventDefault();
    router.push(localizePath(`${pathname}${current}`, option));
  };
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      {others.map((option) => (
        <FocusableLink
          key={option}
          focusKey={focusKey ? `${focusKey}:${option}` : undefined}
          href={`${pathname}${search}`}
          targetLocale={option}
          hrefLang={LOCALE_TAGS[option]}
          lang={LOCALE_TAGS[option]}
          onClick={(event) => go(event, option)}
          className={
            variant === "pill"
              ? cn(buttonVariants({ variant: "secondary", size: "sm" }), "gap-2")
              : "inline-flex items-center gap-1.5 underline underline-offset-2 hover:text-text-primary data-[focused=true]:text-text-primary data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1"
          }
        >
          <Languages aria-hidden className="size-4" />
          {LOCALE_NAMES[option]}
        </FocusableLink>
      ))}
    </span>
  );
}
