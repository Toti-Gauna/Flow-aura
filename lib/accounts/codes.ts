/**
 * Código de activación que muestra la TV ("BKTR-MZQW"): ocho consonantes sin vocales (no
 * forman palabras) ni letras que se confunden, como recomienda RFC 8628. 20⁸ ≈ 2,6 × 10¹⁰
 * combinaciones, con vencimiento a los 10 minutos y límite de intentos.
 */
export const USER_CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
export const USER_CODE_LENGTH = 8;

/** Minutos que dura un código. */
export const ACTIVATION_TTL_MINUTES = 10;
/** Segundos entre consultas de la TV. */
export const ACTIVATION_POLL_SECONDS = 3;

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** Código nuevo, normalizado (sin guion). Muestreo por rechazo: sin sesgo hacia ninguna letra. */
export function createUserCode(): string {
  const size = USER_CODE_ALPHABET.length;
  const limit = 256 - (256 % size);
  let code = "";
  while (code.length < USER_CODE_LENGTH) {
    for (const byte of randomBytes(USER_CODE_LENGTH * 2)) {
      if (byte >= limit) continue;
      code += USER_CODE_ALPHABET[byte % size];
      if (code.length === USER_CODE_LENGTH) break;
    }
  }
  return code;
}

/** Lo que tipeó la persona → código normalizado, o `null` si no puede ser uno. */
export function normalizeUserCode(input: string): string | null {
  const letters = input.toUpperCase().replace(/[^A-Z]/g, "");
  if (letters.length !== USER_CODE_LENGTH) return null;
  for (const letter of letters) if (!USER_CODE_ALPHABET.includes(letter)) return null;
  return letters;
}

/** "BKTRMZQW" → "BKTR-MZQW". */
export function formatUserCode(code: string): string {
  const half = USER_CODE_LENGTH / 2;
  return `${code.slice(0, half)}-${code.slice(half)}`;
}

/** Nombre legible del dispositivo que pide la activación, a partir del user agent. */
export function deviceName(userAgent: string, platform: string): string {
  if (/Tizen/i.test(userAgent)) return "Samsung Smart TV";
  if (/Web0S|webOS/i.test(userAgent)) return "LG Smart TV";
  if (/Android TV|BRAVIA|AFT[A-Z]/i.test(userAgent)) return "Android TV";
  if (platform === "tv") return "Smart TV";
  if (platform === "mobile") return "Celular";
  return "Navegador";
}

/** Los nombres genéricos se guardan en español: en inglés se muestran traducidos. */
export function displayDeviceName(name: string, locale: "es" | "en"): string {
  if (locale === "es") return name;
  if (name === "Celular") return "Phone";
  if (name === "Navegador") return "Browser";
  return name;
}
