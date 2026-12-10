import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, LOCALES, type Locale } from "./locales";

/**
 * Primera visita: si el navegador prefiere otro idioma de Aura, abre la misma pantalla en ese
 * idioma antes del primer pintado. Recuerda el resultado, así que corre una sola vez por
 * navegador: después manda la dirección (un link en inglés se abre en inglés) y el selector de
 * idioma. Se serializa en el script inline: recibe todo por parámetro y no toca nada fuera de
 * su cuerpo.
 */
export function bootLocale(
  win: Window,
  key: string,
  page: string,
  locales: readonly string[],
  fallback: string,
  basePath: string,
): string | null {
  let stored: string | null = null;
  try {
    stored = win.localStorage.getItem(key);
  } catch {
    return null;
  }
  if (stored) return null;
  const languages = win.navigator.languages?.length
    ? win.navigator.languages
    : [win.navigator.language || ""];
  let preferred = fallback;
  for (const language of languages) {
    const base = (language || "").toLowerCase().split("-")[0] ?? "";
    if (locales.indexOf(base) !== -1) {
      preferred = base;
      break;
    }
  }
  try {
    win.localStorage.setItem(key, preferred);
  } catch {
    return null;
  }
  if (preferred === page || win.navigator.webdriver) return null;
  let path = win.location.pathname;
  if (basePath && path.indexOf(basePath) === 0) path = path.slice(basePath.length) || "/";
  if (page !== fallback) path = path.slice(page.length + 1) || "/";
  const prefix = preferred === fallback ? "" : `/${preferred}`;
  const target = `${basePath}${prefix}${prefix && path === "/" ? "/" : path}${win.location.search}${win.location.hash}`;
  win.location.replace(target);
  return target;
}

/** Script inline del `<head>` para la página en `locale`. */
export function localeBootScript(locale: Locale): string {
  const args = [
    "window",
    JSON.stringify(LOCALE_STORAGE_KEY),
    JSON.stringify(locale),
    JSON.stringify(LOCALES),
    JSON.stringify(DEFAULT_LOCALE),
    JSON.stringify(process.env.NEXT_PUBLIC_BASE_PATH ?? ""),
  ].join(",");
  return `try{(${bootLocale.toString()})(${args})}catch(e){}`;
}
