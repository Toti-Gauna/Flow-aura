import { Bookmark, House, Radio, Search, Sparkles, type LucideIcon } from "lucide-react";

import type { Locale } from "@/lib/i18n/locales";

export interface NavItem {
  href: "/home" | "/live" | "/search" | "/aura" | "/my-list";
  label: Readonly<Record<Locale, string>>;
  icon: LucideIcon;
}

/** Navegación principal, igual en las tres plataformas (cambia la forma, no el contenido). */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/home", label: { es: "Inicio", en: "Home" }, icon: House },
  { href: "/live", label: { es: "En vivo", en: "Live" }, icon: Radio },
  { href: "/search", label: { es: "Buscar", en: "Search" }, icon: Search },
  { href: "/aura", label: { es: "Aura", en: "Aura" }, icon: Sparkles },
  { href: "/my-list", label: { es: "Mi Lista", en: "My List" }, icon: Bookmark },
];

/** Nombre de la navegación principal (landmark) en cada idioma. */
export const NAV_LABEL: Readonly<Record<Locale, string>> = { es: "Principal", en: "Main" };

export const HOME_HREF = "/home";
export const SECTION_HREFS = NAV_ITEMS.map((item) => item.href);

/** Sección activa para una ruta (las fichas de título no marcan ninguna). */
export function activeSection(pathname: string): NavItem["href"] | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return (
    NAV_ITEMS.find((item) => path === item.href || path.startsWith(`${item.href}/`))?.href ?? null
  );
}
