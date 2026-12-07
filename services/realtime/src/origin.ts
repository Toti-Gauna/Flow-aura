import { isPrivateHost } from "../../../lib/games/aura-flow/network";

/**
 * Control de origen del handshake WebSocket. Evita que una página de otro sitio use la
 * sesión del navegador para conectarse. En desarrollo se aceptan orígenes de la red local
 * para poder jugar con celulares reales contra `pnpm dev`.
 */

export interface OriginPolicy {
  production: boolean;
  allowedOrigins: readonly string[];
}

export function isOriginAllowed(origin: string | undefined, policy: OriginPolicy): boolean {
  if (policy.allowedOrigins.includes("*")) return true;
  // Clientes que no son navegadores (tests, herramientas) no envían Origin.
  if (!origin) return !policy.production;
  if (policy.allowedOrigins.includes(origin)) return true;
  if (policy.production) return false;
  try {
    const { protocol, hostname } = new URL(origin);
    return (protocol === "http:" || protocol === "https:") && isPrivateHost(hostname);
  } catch {
    return false;
  }
}
