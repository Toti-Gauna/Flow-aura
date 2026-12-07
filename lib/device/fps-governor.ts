/**
 * Regulador de cuadros: si la pantalla sostiene menos de 45 fps durante 2 segundos, pide
 * bajar un tier gráfico (menos partículas, menor densidad de píxeles). Mide en tramos de
 * 500 ms; una pausa larga (pestaña oculta, GC puntual) reinicia la medición en vez de contar
 * como lentitud.
 */

export const FPS_FLOOR = 45;
export const SLOW_WINDOW_MS = 2_000;
const BUCKET_MS = 500;
const PAUSE_MS = 250;

export class FpsGovernor {
  private last: number | null = null;
  private bucketStart = 0;
  private bucketFrames = 0;
  private slowSince: number | null = null;

  constructor(
    private readonly floor = FPS_FLOOR,
    private readonly windowMs = SLOW_WINDOW_MS,
  ) {}

  /** Registra un cuadro (`requestAnimationFrame`). Devuelve true si hay que bajar un tier. */
  frame(time: number): boolean {
    if (this.last === null || time - this.last > PAUSE_MS) {
      this.reset(time);
      return false;
    }
    this.last = time;
    this.bucketFrames++;
    const elapsed = time - this.bucketStart;
    if (elapsed < BUCKET_MS) return false;

    const fps = (this.bucketFrames * 1000) / elapsed;
    if (fps >= this.floor) this.slowSince = null;
    else this.slowSince ??= this.bucketStart;
    this.bucketStart = time;
    this.bucketFrames = 0;

    if (this.slowSince !== null && time - this.slowSince >= this.windowMs) {
      this.reset(time);
      return true;
    }
    return false;
  }

  reset(time: number): void {
    this.last = time;
    this.bucketStart = time;
    this.bucketFrames = 0;
    this.slowSince = null;
  }
}
