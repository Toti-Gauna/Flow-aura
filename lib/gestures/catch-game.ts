import type { Point } from "./pose";

/**
 * "Atrapá el aura": el minijuego del final del tutorial. Aparecen auras por la pantalla; hay
 * que llevar el puntero hasta una y hacer la pinza para atraparla. Es práctica del modo
 * puntero (mover y hacer clic) con puntaje. Lógica pura: recibe dónde está el puntero y los
 * clics, y dice qué pasó.
 */

export interface CatchOrb {
  id: number;
  /** Posición, de 0 a 1 en la pantalla. */
  x: number;
  y: number;
  bornAt: number;
  /** Las doradas valen el triple y duran menos. */
  golden: boolean;
}

export type CatchEvent =
  | { type: "caught"; orb: CatchOrb; points: number; combo: number }
  | { type: "missed" }
  | { type: "expired"; orb: CatchOrb }
  | { type: "over"; score: number };

export interface CatchState {
  orbs: readonly CatchOrb[];
  score: number;
  /** Atrapadas seguidas sin errar ni dejar vencer una. */
  combo: number;
  caught: number;
  /** ms que quedan. */
  remaining: number;
  over: boolean;
}

export interface CatchOptions {
  durationMs?: number;
  /** Auras en pantalla a la vez. */
  orbs?: number;
  /** Cuánto vive un aura sin que la atrapen (ms). */
  lifeMs?: number;
  /** Radio para atraparla, en fracción del lado corto de la pantalla. */
  radius?: number;
  /** Ancho/alto de la pantalla (para que el radio sea un círculo). */
  aspect?: number;
  random?: () => number;
}

export const CATCH_POINTS = 10;
/** El combo multiplica hasta acá. */
export const CATCH_MAX_COMBO = 5;
/** Zona donde aparecen (lejos de los bordes y de los carteles de arriba y abajo). */
const AREA = { left: 0.12, right: 0.88, top: 0.2, bottom: 0.72 } as const;

export class CatchGame {
  private readonly durationMs: number;
  private readonly count: number;
  private readonly lifeMs: number;
  private readonly radius: number;
  private readonly aspect: number;
  private readonly random: () => number;
  private orbs: CatchOrb[] = [];
  private startedAt: number | null = null;
  private nextId = 1;
  private score = 0;
  private combo = 0;
  private caught = 0;
  private over = false;
  private now = 0;

  constructor(options: CatchOptions = {}) {
    this.durationMs = options.durationMs ?? 30_000;
    this.count = options.orbs ?? 3;
    this.lifeMs = options.lifeMs ?? 7000;
    this.radius = options.radius ?? 0.11;
    this.aspect = options.aspect ?? 16 / 9;
    this.random = options.random ?? Math.random;
  }

  get state(): CatchState {
    const elapsed = this.startedAt === null ? 0 : this.now - this.startedAt;
    return {
      orbs: this.orbs,
      score: this.score,
      combo: this.combo,
      caught: this.caught,
      remaining: Math.max(0, this.durationMs - elapsed),
      over: this.over,
    };
  }

  /** Distancia entre dos puntos de la pantalla, en lados cortos. */
  private distance(a: Point, b: Point): number {
    const wide = this.aspect >= 1;
    const dx = (a.x - b.x) * (wide ? this.aspect : 1);
    const dy = (a.y - b.y) * (wide ? 1 : 1 / this.aspect);
    return Math.hypot(dx, dy);
  }

  private spawn(t: number): void {
    // Lejos de las que ya están (unos intentos; si no hay lugar, donde caiga).
    let best: Point = { x: 0.5, y: 0.5 };
    let bestGap = -1;
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = {
        x: AREA.left + this.random() * (AREA.right - AREA.left),
        y: AREA.top + this.random() * (AREA.bottom - AREA.top),
      };
      const gap = this.orbs.reduce(
        (min, orb) => Math.min(min, this.distance(orb, candidate)),
        Infinity,
      );
      if (gap > bestGap) {
        bestGap = gap;
        best = candidate;
      }
      if (gap > this.radius * 3) break;
    }
    this.orbs.push({
      id: this.nextId++,
      ...best,
      bornAt: t,
      golden: this.caught > 0 && this.caught % 6 === 5,
    });
  }

  /**
   * Un cuadro: `click` es dónde se hizo la pinza en este cuadro (si se hizo). Devuelve lo que
   * pasó. El reloj arranca con el primer cuadro.
   */
  update(click: Point | null, t: number): CatchEvent[] {
    if (this.over) return [];
    this.startedAt ??= t;
    this.now = t;
    const events: CatchEvent[] = [];
    if (t - this.startedAt >= this.durationMs) {
      this.over = true;
      this.orbs = [];
      return [{ type: "over", score: this.score }];
    }
    for (const orb of [...this.orbs]) {
      const life = orb.golden ? this.lifeMs * 0.6 : this.lifeMs;
      if (t - orb.bornAt < life) continue;
      this.orbs = this.orbs.filter((item) => item !== orb);
      this.combo = 0;
      events.push({ type: "expired", orb });
    }
    if (click) {
      let hit: CatchOrb | null = null;
      let nearest = this.radius;
      for (const orb of this.orbs) {
        const d = this.distance(orb, click);
        if (d <= nearest) {
          nearest = d;
          hit = orb;
        }
      }
      if (hit) {
        this.orbs = this.orbs.filter((item) => item !== hit);
        this.combo = Math.min(CATCH_MAX_COMBO, this.combo + 1);
        this.caught++;
        const points = CATCH_POINTS * this.combo * (hit.golden ? 3 : 1);
        this.score += points;
        events.push({ type: "caught", orb: hit, points, combo: this.combo });
      } else {
        this.combo = 0;
        events.push({ type: "missed" });
      }
    }
    while (this.orbs.length < this.count) this.spawn(t);
    return events;
  }
}

/** El mejor puntaje, guardado en el dispositivo. */
export const CATCH_BEST_KEY = "flow-aura:gestures:catch-best";

export function loadCatchBest(): number {
  try {
    const value = Number(window.localStorage.getItem(CATCH_BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

/** Guarda el puntaje si es el mejor. Devuelve el mejor que queda. */
export function saveCatchBest(score: number): number {
  const best = Math.max(loadCatchBest(), Math.floor(score));
  try {
    window.localStorage.setItem(CATCH_BEST_KEY, String(best));
  } catch {
    // Sin almacenamiento: dura hasta recargar.
  }
  return best;
}
