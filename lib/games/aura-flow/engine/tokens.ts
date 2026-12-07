import { hmacSha256, timingSafeEqual, toHex } from "../crypto/hmac";

/**
 * Tokens de reconexión firmados con HMAC-SHA256: `nonce (24 hex) + firma (24 hex)`.
 * La firma ata el token a la sala y al rol: un token de otra sala o inventado se descarta
 * antes de consultar ningún registro. La sala además guarda a quién pertenece cada token
 * válido, para poder revocarlo (expulsión, salida).
 */

export type TokenScope = "board" | "player";

const NONCE_HEX = 24;
const SIGNATURE_HEX = 24;
export const TOKEN_PATTERN = /^[0-9a-f]{48}$/;

export class TokenSigner {
  constructor(private readonly secret: string) {
    if (secret.length < 16) throw new Error("El secreto de tokens necesita al menos 16 caracteres");
  }

  private signature(scope: TokenScope, code: string, nonce: string): string {
    return toHex(hmacSha256(this.secret, `${scope}|${code}|${nonce}`)).slice(0, SIGNATURE_HEX);
  }

  /** `entropy` es hex aleatorio de al menos 24 caracteres (`secureToken`). */
  issue(scope: TokenScope, code: string, entropy: string): string {
    const nonce = entropy.slice(0, NONCE_HEX);
    if (!/^[0-9a-f]{24}$/.test(nonce)) throw new Error("Entropía insuficiente para el token");
    return nonce + this.signature(scope, code, nonce);
  }

  verify(token: string, scope: TokenScope, code: string): boolean {
    if (!TOKEN_PATTERN.test(token)) return false;
    const nonce = token.slice(0, NONCE_HEX);
    return timingSafeEqual(token.slice(NONCE_HEX), this.signature(scope, code, nonce));
  }
}
