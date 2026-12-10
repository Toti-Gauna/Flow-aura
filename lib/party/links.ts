import { BASE_PATH, DEMO_MODE, STATIC_SITE } from "@/lib/games/aura-flow/client/demo";
import { DEFAULT_LOCALE, type Locale, localizePath } from "@/lib/i18n/locales";

/** Ruta para sumarse a una Watch Party (la del QR). El sitio estático usa `/party/?code=`. */
export function partyJoinPath(code: string, staticSite: boolean = STATIC_SITE): string {
  return staticSite ? `/party/?code=${code}` : `/party?code=${code}`;
}

/** URL absoluta para el QR y para compartir (en el idioma de quien invita). */
export function partyJoinUrl(
  origin: string,
  code: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return `${origin}${BASE_PATH}${localizePath(partyJoinPath(code), locale)}`;
}

/** Agrega la sala a una URL del player (`/watch/<slug>?t=1&e=2`). */
export function withParty(href: string, code: string, host: boolean): string {
  const [path, search = ""] = href.split("?");
  const query = new URLSearchParams(search);
  query.set("party", code);
  if (host) query.set("anfitrion", "1");
  else query.delete("anfitrion");
  return `${path}?${query.toString()}`;
}

/** Lee la sala de la URL del player. */
export function partyFromSearch(search: string): { code: string; host: boolean } | null {
  const query = new URLSearchParams(search);
  const code = query.get("party");
  if (!code || !/^\d{6}$/.test(code)) return null;
  return { code, host: query.get("anfitrion") === "1" };
}

/** Sin servicio realtime: la Watch Party es entre pestañas del mismo navegador. */
export const LOCAL_PARTY = DEMO_MODE;
