/**
 * Hash de contraseñas y PIN con PBKDF2-SHA256 de WebCrypto: el mismo código corre en el
 * servidor (Node) y en el navegador (la demo sin servidor). Formato guardado:
 * `pbkdf2$<iteraciones>$<sal base64url>$<hash base64url>`.
 */

/** OWASP recomienda 600 000 iteraciones para PBKDF2-HMAC-SHA256. */
export const PASSWORD_ITERATIONS = 600_000;
/** El PIN tiene 4 dígitos: el hash no lo protege de probar los 10 000; lo protege el límite de intentos. */
export const PIN_ITERATIONS = 100_000;

const SALT_BYTES = 16;
const HASH_BITS = 256;

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** Token aleatorio en base64url (32 bytes = 256 bits por defecto). */
export function randomToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return toBase64Url(buffer);
}

/** Id corto aleatorio para registros de la demo sin servidor. */
export function randomId(prefix: string): string {
  return `${prefix}_${randomToken(12)}`;
}

/** SHA-256 en hex: así se guardan los tokens de sesión y los códigos de dispositivo. */
export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function derive(secret: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    HASH_BITS,
  );
  return new Uint8Array(bits);
}

export async function hashSecret(
  secret: string,
  iterations = PASSWORD_ITERATIONS,
): Promise<string> {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await derive(secret, salt, iterations);
  return `pbkdf2$${iterations}$${toBase64Url(salt)}$${toBase64Url(hash)}`;
}

/** Comparación en tiempo constante (no corta en el primer byte distinto). */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  a.forEach((byte, i) => {
    diff |= byte ^ (b[i] ?? 0);
  });
  return diff === 0;
}

export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const [scheme, rawIterations, rawSalt, rawHash] = stored.split("$");
  const iterations = Number(rawIterations);
  if (scheme !== "pbkdf2" || !Number.isInteger(iterations) || iterations < 1 || !rawSalt) {
    return false;
  }
  try {
    const expected = fromBase64Url(rawHash ?? "");
    const actual = await derive(secret, fromBase64Url(rawSalt), iterations);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/**
 * Hash con el que se compara cuando el email no existe, para que "no existe" y "contraseña
 * incorrecta" tarden lo mismo.
 */
const decoys = new Map<number, Promise<string>>();
export function decoyHash(iterations = PASSWORD_ITERATIONS): Promise<string> {
  let decoy = decoys.get(iterations);
  if (!decoy) {
    decoy = hashSecret(randomToken(), iterations);
    decoys.set(iterations, decoy);
  }
  return decoy;
}
