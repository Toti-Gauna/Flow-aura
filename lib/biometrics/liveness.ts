/**
 * Prueba de vida: un desafío que una foto impresa (o en una pantalla) no pasa. Se pide girar
 * la cabeza hacia un lado elegido al azar y volver al centro; el giro se mide con los 68
 * puntos de la cara: dónde queda la nariz entre los dos bordes del contorno. En una foto que
 * se mueve, se inclina o se dobla, la nariz sigue en el medio del contorno; en una cabeza que
 * gira, se corre hacia un borde.
 *
 * Todo es puro (sin cámara ni reloj propio): se prueba con puntos sintéticos.
 */

export interface Point {
  x: number;
  y: number;
}

/** Hacia dónde gira la persona, desde su punto de vista. */
export type TurnDirection = "left" | "right";

/** Cantidad de puntos del modelo de 68 (contorno 0–16, nariz 27–35). */
export const LANDMARK_COUNT = 68;
const NOSE_TIP = 30;
const JAW_RIGHT_SIDE = [0, 1, 2] as const;
const JAW_LEFT_SIDE = [14, 15, 16] as const;

function meanX(points: readonly Point[], indexes: readonly number[]): number {
  let sum = 0;
  for (const index of indexes) sum += (points[index] as Point).x;
  return sum / indexes.length;
}

/**
 * Giro de la cabeza entre -1 y 1 a partir de los 68 puntos (en la imagen SIN espejar):
 * 0 de frente, positivo si la persona gira hacia SU izquierda, negativo hacia su derecha.
 * Es la posición de la punta de la nariz entre los dos bordes del contorno (0 = justo en el
 * medio, ±1 = sobre un borde). `null` si los puntos no sirven.
 */
export function estimateYaw(points: readonly Point[]): number | null {
  if (points.length < LANDMARK_COUNT) return null;
  // En la imagen sin espejar, el lado derecho de la persona queda a la izquierda.
  const edgeA = meanX(points, JAW_RIGHT_SIDE);
  const edgeB = meanX(points, JAW_LEFT_SIDE);
  const width = edgeB - edgeA;
  const nose = (points[NOSE_TIP] as Point).x;
  if (!Number.isFinite(width) || !Number.isFinite(nose) || width <= 1e-6) return null;
  const yaw = ((nose - edgeA) / width - 0.5) * 2;
  return Math.max(-1, Math.min(1, yaw));
}

/** Elige el lado del desafío. `random` se inyecta en los tests. */
export function pickDirection(random: () => number = Math.random): TurnDirection {
  return random() < 0.5 ? "left" : "right";
}

export type LivenessPhase = "centre" | "turn" | "return" | "passed" | "failed";
export type LivenessFailure = "timeout" | "wrong-direction" | "face-lost";

export interface LivenessConfig {
  /** Giro mínimo (|yaw|) para dar por hecho el giro pedido. */
  turn: number;
  /** Giro máximo (|yaw|) para considerar la cara de frente. */
  centre: number;
  /** Cuadros seguidos de frente para empezar. */
  centreFrames: number;
  /** Cuadros seguidos girado. */
  turnFrames: number;
  /** Cuadros seguidos de frente al volver. */
  returnFrames: number;
  /** Tiempo máximo de cada etapa (ms). */
  centreTimeoutMs: number;
  turnTimeoutMs: number;
  returnTimeoutMs: number;
  /**
   * Cuadros mínimos de cada etapa antes de darla por vencida. En un dispositivo lento (un
   * cuadro cada varios segundos) el tiempo solo no alcanzaría ni para los cuadros que pide
   * la etapa: el tiempo vence recién cuando pasaron el tiempo Y estos cuadros.
   */
  centreMinFrames: number;
  turnMinFrames: number;
  returnMinFrames: number;
  /** Con el desafío en marcha, cuánto puede faltar la cara antes de fallar (ms)… */
  lostMs: number;
  /** …y cuántos cuadros seguidos sin cara hacen falta además (por lo mismo). */
  lostFrames: number;
}

export const LIVENESS_CONFIG: LivenessConfig = {
  turn: 0.3,
  centre: 0.14,
  centreFrames: 3,
  turnFrames: 2,
  returnFrames: 3,
  centreTimeoutMs: 12_000,
  turnTimeoutMs: 8_000,
  returnTimeoutMs: 6_000,
  centreMinFrames: 12,
  turnMinFrames: 10,
  returnMinFrames: 8,
  lostMs: 1_500,
  lostFrames: 3,
};

export interface LivenessState {
  phase: LivenessPhase;
  direction: TurnDirection;
  /** Cuándo empezó la etapa actual (ms). */
  phaseStartedAt: number;
  /** Cuadros seguidos que cumplen lo que pide la etapa. */
  frames: number;
  /** Cuadros seguidos girando para el otro lado. */
  wrongFrames: number;
  /** Cuadros procesados en la etapa actual (con o sin cara). */
  phaseFrames: number;
  /** Cuadros seguidos sin cara. */
  missed: number;
  /** Última vez que se vio la cara (ms). */
  lastSeenAt: number;
  failure: LivenessFailure | null;
}

export interface LivenessSample {
  /** Giro estimado (`estimateYaw`). */
  yaw: number;
  /**
   * Si este cuadro cuenta para sostener el centro. Lo usa la verificación para exigir que,
   * además de estar de frente, la cara sea la registrada. Por defecto, sí.
   */
  hold?: boolean;
}

export function createLiveness(direction: TurnDirection, now: number): LivenessState {
  return {
    phase: "centre",
    direction,
    phaseStartedAt: now,
    frames: 0,
    wrongFrames: 0,
    phaseFrames: 0,
    missed: 0,
    lastSeenAt: now,
    failure: null,
  };
}

function fail(state: LivenessState, failure: LivenessFailure): LivenessState {
  return { ...state, phase: "failed", failure, frames: 0, wrongFrames: 0 };
}

function enter(state: LivenessState, phase: LivenessPhase, now: number): LivenessState {
  return {
    ...state,
    phase,
    phaseStartedAt: now,
    frames: 0,
    wrongFrames: 0,
    phaseFrames: 0,
    missed: 0,
    lastSeenAt: now,
  };
}

const TIMEOUT_OF = {
  centre: ["centreTimeoutMs", "centreMinFrames"],
  turn: ["turnTimeoutMs", "turnMinFrames"],
  return: ["returnTimeoutMs", "returnMinFrames"],
} as const;

/**
 * Un paso del desafío con el cuadro que acaba de llegar (`null`: no se ve ninguna cara).
 *
 *   centre ──de frente N cuadros──▶ turn ──girado al lado pedido──▶ return ──de frente──▶ passed
 *
 * Falla (y hay que empezar de nuevo, con otro lado al azar) si se acaba el tiempo de una
 * etapa, si la cabeza gira para el otro lado o si la cara desaparece en pleno desafío. Una
 * imagen quieta nunca sale de `turn`: termina en `timeout`. Cada llamada es un cuadro
 * procesado.
 */
export function stepLiveness(
  state: LivenessState,
  sample: LivenessSample | null,
  now: number,
  config: LivenessConfig = LIVENESS_CONFIG,
): LivenessState {
  if (state.phase === "passed" || state.phase === "failed") return state;
  const phase = state.phase;
  const [timeoutKey, minFramesKey] = TIMEOUT_OF[phase];

  if (
    now - state.phaseStartedAt > config[timeoutKey] &&
    state.phaseFrames >= config[minFramesKey]
  ) {
    return fail(state, "timeout");
  }
  const counted = { ...state, phaseFrames: state.phaseFrames + 1 };

  if (!sample || !Number.isFinite(sample.yaw)) {
    const missed = state.missed + 1;
    // Antes de empezar se puede salir y volver; con el desafío en marcha, no: alguien
    // podría cambiar lo que tiene la cámara enfrente.
    if (
      phase !== "centre" &&
      now - state.lastSeenAt > config.lostMs &&
      missed >= config.lostFrames
    ) {
      return fail(counted, "face-lost");
    }
    return { ...counted, frames: 0, wrongFrames: 0, missed };
  }

  const seen = { ...counted, lastSeenAt: now, missed: 0 };
  // Giro hacia el lado pedido: positivo cuando la persona va para donde se le dijo.
  const toward = state.direction === "left" ? sample.yaw : -sample.yaw;
  const centred = Math.abs(sample.yaw) <= config.centre;

  if (phase === "centre") {
    if (!centred || sample.hold === false) return { ...seen, frames: 0 };
    const frames = state.frames + 1;
    return frames >= config.centreFrames ? enter(seen, "turn", now) : { ...seen, frames };
  }

  if (phase === "turn") {
    if (toward <= -config.turn) {
      const wrongFrames = state.wrongFrames + 1;
      return wrongFrames >= config.turnFrames
        ? fail(seen, "wrong-direction")
        : { ...seen, frames: 0, wrongFrames };
    }
    if (toward < config.turn) return { ...seen, frames: 0, wrongFrames: 0 };
    const frames = state.frames + 1;
    return frames >= config.turnFrames
      ? enter(seen, "return", now)
      : { ...seen, frames, wrongFrames: 0 };
  }

  // return
  if (!centred || sample.hold === false) return { ...seen, frames: 0 };
  const frames = state.frames + 1;
  return frames >= config.returnFrames ? enter(seen, "passed", now) : { ...seen, frames };
}

/** Avance del desafío entre 0 y 1, para dibujarlo. */
export function livenessProgress(
  state: LivenessState,
  config: LivenessConfig = LIVENESS_CONFIG,
): number {
  const part = (frames: number, total: number) => Math.min(frames / Math.max(total, 1), 1) / 3;
  switch (state.phase) {
    case "centre":
      return part(state.frames, config.centreFrames);
    case "turn":
      return 1 / 3 + part(state.frames, config.turnFrames);
    case "return":
      return 2 / 3 + part(state.frames, config.returnFrames);
    case "passed":
      return 1;
    case "failed":
      return 0;
  }
}
