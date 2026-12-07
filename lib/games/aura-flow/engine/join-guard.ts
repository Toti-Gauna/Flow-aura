/**
 * Freno a la fuerza bruta de códigos y tokens. Cuenta los intentos fallidos de entrar a una
 * sala (código inexistente, token inválido) por origen (la IP en el servicio WebSocket) y,
 * al pasar el límite dentro de la ventana, bloquea ese origen por un rato. Con 20⁴ códigos
 * posibles, 8 fallos cada 5 minutos hacen inviable recorrerlos.
 */

export interface JoinGuardOptions {
  /** Fallos permitidos dentro de la ventana antes de bloquear. */
  maxFailures: number;
  windowMs: number;
  blockMs: number;
}

export const DEFAULT_JOIN_GUARD: JoinGuardOptions = {
  maxFailures: 8,
  windowMs: 60_000,
  blockMs: 5 * 60_000,
};

interface Entry {
  failures: number[];
  blockedUntil: number;
}

export class JoinGuard {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly options: JoinGuardOptions = DEFAULT_JOIN_GUARD) {}

  /** Milisegundos que le faltan al bloqueo de este origen, o 0 si puede intentar. */
  retryAfter(key: string, now: number): number {
    const entry = this.entries.get(key);
    return entry && entry.blockedUntil > now ? entry.blockedUntil - now : 0;
  }

  /** Registra un fallo. Devuelve true si con este fallo el origen quedó bloqueado. */
  fail(key: string, now: number): boolean {
    const entry = this.entries.get(key) ?? { failures: [], blockedUntil: 0 };
    entry.failures = entry.failures.filter((at) => now - at < this.options.windowMs);
    entry.failures.push(now);
    this.entries.set(key, entry);
    if (entry.failures.length < this.options.maxFailures) return false;
    entry.failures = [];
    entry.blockedUntil = now + this.options.blockMs;
    return true;
  }

  /** Orígenes con fallos o bloqueos en memoria. Entrar bien no borra los fallos. */
  get size(): number {
    return this.entries.size;
  }

  /** Olvida orígenes sin bloqueo ni fallos recientes (se llama en el barrido de salas). */
  sweep(now: number): void {
    for (const [key, entry] of this.entries) {
      const recent = entry.failures.some((at) => now - at < this.options.windowMs);
      if (!recent && entry.blockedUntil <= now) this.entries.delete(key);
    }
  }
}
