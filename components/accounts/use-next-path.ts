"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Adónde volver después de ingresar (`?next=/activar?codigo=…`). Solo rutas internas: un
 * `next` externo (`//otro.sitio`) se ignora. Se lee en el cliente (el sitio estático no
 * tiene servidor que lo lea).
 */
export function safeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

export function useNextPath(): string | null {
  return useSyncExternalStore(
    noop,
    () => safeNextPath(new URLSearchParams(window.location.search).get("next")),
    () => null,
  );
}

/** Lleva el `next` a otra pantalla de cuenta (ingresar ↔ crear cuenta). */
export function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
