import { Bookmark, House, Radio, Search, Sparkles, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: "/home" | "/live" | "/search" | "/aura" | "/my-list";
  label: string;
  icon: LucideIcon;
}

/** Navegación principal, igual en las tres plataformas (cambia la forma, no el contenido). */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/home", label: "Inicio", icon: House },
  { href: "/live", label: "En vivo", icon: Radio },
  { href: "/search", label: "Buscar", icon: Search },
  { href: "/aura", label: "Aura", icon: Sparkles },
  { href: "/my-list", label: "Mi Lista", icon: Bookmark },
];

export const HOME_HREF = "/home";
export const SECTION_HREFS = NAV_ITEMS.map((item) => item.href);

/** Sección activa para una ruta (las fichas de título no marcan ninguna). */
export function activeSection(pathname: string): NavItem["href"] | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return (
    NAV_ITEMS.find((item) => path === item.href || path.startsWith(`${item.href}/`))?.href ?? null
  );
}
