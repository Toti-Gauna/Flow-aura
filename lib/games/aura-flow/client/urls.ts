import { DEFAULT_LOCALE, type Locale, localizePath } from "@/lib/i18n/locales";

import { BASE_PATH, DEMO_MODE, phonePath, STATIC_SITE } from "./demo";
import { REALTIME_DEFAULT_PORT } from "../constants";

/** Ubicación mínima de la página (subconjunto de `window.location`). */
export interface PageLocation {
  protocol: string;
  hostname: string;
  port: string;
  origin: string;
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isLoopback(hostname: string): boolean {
  return LOOPBACK.has(hostname);
}

/**
 * URL del servicio realtime. Sin configuración, usa el mismo host que la página en el
 * puerto 4001: así un celular que abrió `http://192.168.0.10:3000` habla con
 * `ws://192.168.0.10:4001`. Si la variable apunta a localhost pero la página se abrió
 * desde otro host (un celular en la red local), se reemplaza el host por el de la página.
 */
export function resolveRealtimeUrl(configured: string | undefined, page: PageLocation): string {
  const scheme = page.protocol === "https:" ? "wss:" : "ws:";
  if (!configured) return `${scheme}//${page.hostname}:${REALTIME_DEFAULT_PORT}`;
  const url = new URL(configured);
  if (isLoopback(url.hostname) && !isLoopback(page.hostname)) url.hostname = page.hostname;
  return url.toString().replace(/\/$/, "");
}

/**
 * Base de la URL que se codifica en el QR. Si la TV abrió la app como `localhost`,
 * un celular no puede llegar a esa dirección: se usa la IP de la red local que informa
 * el servidor de desarrollo, con el mismo puerto.
 */
export function resolveJoinBase(page: PageLocation, lanAddresses: readonly string[]): string {
  const lan = lanAddresses[0];
  if (!isLoopback(page.hostname) || !lan) return page.origin;
  return `${page.protocol}//${lan}${page.port ? `:${page.port}` : ""}`;
}

/** URL absoluta del celular para una sala (QR y botón de la demo), en el idioma de la TV. */
export function joinUrl(
  base: string,
  code: string,
  {
    staticSite = STATIC_SITE || DEMO_MODE,
    basePath = BASE_PATH,
    locale = DEFAULT_LOCALE,
  }: { staticSite?: boolean; basePath?: string; locale?: Locale } = {},
): string {
  return `${base}${basePath}${localizePath(phonePath(code, staticSite), locale)}`;
}

/** Texto corto para mostrar debajo del QR (sin protocolo). */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "");
}
