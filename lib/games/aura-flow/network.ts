/** Utilidades de red local para jugar en desarrollo con celulares reales. */

const PRIVATE_HOST =
  /^(localhost|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|\[::1\])$/;

const PRIVATE_IPV4 =
  /^(10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

/** Loopback o rango privado (RFC 1918). */
export function isPrivateHost(hostname: string): boolean {
  return PRIVATE_HOST.test(hostname);
}

export interface NetworkInterfaceInfo {
  address: string;
  family: string | number;
  internal: boolean;
}

/**
 * IPv4 privadas de la máquina, ordenadas para preferir las redes domésticas (192.168.x)
 * sobre las de contenedores o VPN (10.x, 172.16–31.x).
 */
export function privateIPv4Addresses(
  interfaces: Record<string, readonly NetworkInterfaceInfo[] | undefined>,
): string[] {
  const rank = (address: string) =>
    address.startsWith("192.168.") ? 0 : address.startsWith("10.") ? 1 : 2;
  const found = Object.values(interfaces)
    .flatMap((entries) => entries ?? [])
    .filter(
      (entry) =>
        (entry.family === "IPv4" || entry.family === 4) &&
        !entry.internal &&
        PRIVATE_IPV4.test(entry.address),
    )
    .map((entry) => entry.address);
  return [...new Set(found)].sort((a, b) => rank(a) - rank(b));
}

/**
 * Patrones de `allowedDevOrigins` de Next.js para las redes privadas: sin esto, el
 * servidor de desarrollo bloquea los recursos que pide un celular abierto por IP.
 */
export function privateDevOriginPatterns(): string[] {
  const ranges = ["10.*.*.*", "192.168.*.*"];
  for (let second = 16; second <= 31; second++) ranges.push(`172.${second}.*.*`);
  return ranges;
}
