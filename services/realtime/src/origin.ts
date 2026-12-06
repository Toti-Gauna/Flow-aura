/**
 * Control de origen del handshake WebSocket. Evita que una página de otro sitio use la
 * sesión del navegador para conectarse. En desarrollo se aceptan orígenes de la red local
 * para poder jugar con celulares reales contra `pnpm dev`.
 */

const PRIVATE_HOST =
  /^(localhost|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|\[::1\])$/;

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
    return (protocol === "http:" || protocol === "https:") && PRIVATE_HOST.test(hostname);
  } catch {
    return false;
  }
}
