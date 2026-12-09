import { formatUserCode } from "@/lib/accounts/codes";
import { BASE_PATH, STATIC_SITE } from "@/lib/games/aura-flow/client/demo";

/** Página donde se aprueba un código (`/activar`, con barra final en el sitio estático). */
export function activationPath(code?: string): string {
  const path = STATIC_SITE ? "/activar/" : "/activar";
  return code ? `${path}?codigo=${formatUserCode(code)}` : path;
}

/** URL absoluta para el QR y para mostrar en la TV. */
export function activationUrl(origin: string, code?: string): string {
  return `${origin}${BASE_PATH}${activationPath(code)}`;
}
