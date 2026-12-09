/**
 * Límite de intentos por ventana deslizante, en memoria del proceso. Alcanza para una
 * instancia; con varias, cada una cuenta lo suyo (ver roadmap: mover a Redis).
 */
export interface RateLimiter {
  /** Cuenta un intento. `retryAfter` en segundos cuando se pasó del límite. */
  hit(key: string, now: number): { ok: true } | { ok: false; retryAfter: number };
  reset(key?: string): void;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>();
  let lastSweep = 0;

  function sweep(now: number): void {
    if (now - lastSweep < windowMs) return;
    lastSweep = now;
    for (const [key, times] of hits) {
      if (times.every((time) => now - time >= windowMs)) hits.delete(key);
    }
  }

  return {
    hit(key, now) {
      sweep(now);
      const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        const oldest = recent[0] ?? now;
        return { ok: false, retryAfter: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
      }
      recent.push(now);
      hits.set(key, recent);
      return { ok: true };
    },
    reset(key) {
      if (key) hits.delete(key);
      else hits.clear();
    },
  };
}
