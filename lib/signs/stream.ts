/**
 * Señas en vivo: recibe texto que va llegando (voz reconocida, con resultados parciales) y lo
 * convierte en una cola de señas que no se reinicia con cada corrección.
 *
 * - **Prefijo estable:** de un resultado parcial solo se toman las palabras que ya aparecieron
 *   igual en el parcial anterior (y nunca la última, que suele cambiar). El resultado final
 *   confirma el resto. Lo ya señado no se vuelve a señar aunque el texto cambie después.
 * - **Atraso acotado:** si lo pendiente supera `maxBacklog`, se saltean primero las palabras
 *   de menor prioridad y después las más viejas, y se acelera hasta el máximo.
 *
 * Es puro: el reloj (`now`, en segundos) llega por parámetro.
 */
import {
  EMPTY_PLAN,
  itemAt,
  MAX_SPEEDUP,
  normalizeWord,
  planEntries,
  resolveText,
  startsPhrase,
  type PlanEntry,
  type PlanItem,
  type SignPlan,
} from "./planner";
import { REST_POSE } from "./pose";
import { samplePose } from "./timeline";
import type { BodyPose } from "./types";

export interface SignStreamOptions {
  /** Segundos de señas pendientes que se toleran antes de saltear (por defecto 5). */
  readonly maxBacklog?: number;
  /** Cuántas palabras se planifican juntas (por defecto 3). */
  readonly chunk?: number;
}

const splitWords = (text: string) => text.split(/\s+/).filter(Boolean);

export class SignStream {
  private readonly maxBacklog: number;
  private readonly chunk: number;
  /** Palabras del parcial anterior de la frase en curso. */
  private previous: string[] = [];
  /** Cuántas palabras de la frase en curso ya se tomaron. */
  private committed = 0;
  private pending: PlanEntry[] = [];
  private plan: SignPlan = EMPTY_PLAN;
  private startedAt = 0;
  private skippedCount = 0;

  constructor(options: SignStreamOptions = {}) {
    this.maxBacklog = options.maxBacklog ?? 5;
    this.chunk = Math.max(1, options.chunk ?? 3);
  }

  /** Palabras salteadas por atraso desde que arrancó. */
  get skipped(): number {
    return this.skippedCount;
  }

  /** Cuántas señas esperan su turno. */
  get backlog(): number {
    return this.pending.length;
  }

  /** Llega texto: un parcial (`final: false`) o la frase cerrada. */
  push(text: string, final: boolean): void {
    const words = splitWords(text);
    let stable = words.length;
    if (!final) {
      stable = 0;
      const limit = Math.min(words.length - 1, this.previous.length);
      while (
        stable < limit &&
        normalizeWord(words[stable]!) === normalizeWord(this.previous[stable]!)
      ) {
        stable += 1;
      }
      // «por» puede ser el comienzo de «por favor»: espera a la palabra siguiente.
      if (stable > this.committed && startsPhrase(words[stable - 1]!)) stable -= 1;
    }
    if (stable > this.committed) {
      this.pending.push(...resolveText(words.slice(this.committed, stable).join(" ")));
      this.committed = stable;
    }
    if (final) {
      this.previous = [];
      this.committed = 0;
    } else {
      this.previous = words;
    }
  }

  /** Avanza la cola: cuando termina el tramo actual arranca el siguiente. */
  update(now: number): void {
    if (this.pending.length === 0) return;
    if (this.plan.items.length > 0 && now < this.startedAt + this.plan.duration) return;
    const speed = this.trim();
    const next = this.pending.splice(0, this.chunk);
    const from = this.sample(now);
    this.plan = planEntries(next, { speed, from });
    this.startedAt = now;
  }

  /** Recorta lo pendiente si hay atraso; devuelve la velocidad para el tramo que sigue. */
  private trim(): number {
    const total = () => this.pending.reduce((sum, entry) => sum + entry.duration, 0);
    const before = total();
    if (before <= this.maxBacklog / 2) return 1;
    const speed = Math.min(MAX_SPEEDUP, before / (this.maxBacklog / 2));
    while (this.pending.length > 1 && total() / speed > this.maxBacklog) {
      let drop = 0;
      for (let index = 1; index < this.pending.length; index += 1) {
        if (this.pending[index]!.priority < this.pending[drop]!.priority) drop = index;
      }
      this.pending.splice(drop, 1);
      this.skippedCount += 1;
    }
    return speed;
  }

  sample(now: number): BodyPose {
    if (this.plan.items.length === 0) return REST_POSE;
    return samplePose(this.plan.keys, now - this.startedAt);
  }

  /** La seña en curso (para el rótulo), o `null`. */
  current(now: number): { item: PlanItem; time: number } | null {
    const time = now - this.startedAt;
    const index = itemAt(this.plan, time);
    return index < 0 ? null : { item: this.plan.items[index]!, time };
  }

  /** ¿Queda algo por señar o se está señando? */
  busy(now: number): boolean {
    return this.pending.length > 0 || now < this.startedAt + this.plan.duration;
  }

  reset(): void {
    this.previous = [];
    this.committed = 0;
    this.pending = [];
    this.plan = EMPTY_PLAN;
    this.startedAt = 0;
  }
}
