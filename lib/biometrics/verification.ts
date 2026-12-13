import { advanceStreak, EMPTY_STREAK, MATCH_THRESHOLD, type MatchStreak } from "./descriptor";
import {
  createLiveness,
  LIVENESS_CONFIG,
  livenessProgress,
  stepLiveness,
  type LivenessConfig,
  type LivenessFailure,
  type LivenessState,
  type TurnDirection,
} from "./liveness";

/**
 * Verificación completa de una cara: identidad + prueba de vida, en una sola máquina de
 * estados pura. Para pasar hace falta, en este orden:
 *
 *   1. de frente, la cara registrada varios cuadros seguidos;
 *   2. girar la cabeza hacia el lado pedido (al azar);
 *   3. volver al centro y que siga siendo la cara registrada (no vale cambiar lo que hay
 *      frente a la cámara durante el giro).
 *
 * Ante la duda, falla: sin cara, sin coincidencia o sin giro no se pasa nunca.
 */

export type VerifyFailure = LivenessFailure | "no-match" | "no-face";

export interface VerifyConfig extends LivenessConfig {
  /** Distancia máxima al descriptor registrado más cercano. */
  threshold: number;
  /** Cuadros seguidos de frente que no coinciden antes de decir "no sos vos". */
  maxMismatches: number;
}

export const VERIFY_CONFIG: VerifyConfig = {
  ...LIVENESS_CONFIG,
  threshold: MATCH_THRESHOLD,
  maxMismatches: 8,
};

export interface VerifySample {
  /** Giro estimado de la cabeza. */
  yaw: number;
  /** Distancia al descriptor registrado más cercano. */
  distance: number;
}

export interface VerifyState {
  liveness: LivenessState;
  streak: MatchStreak;
  /** Cuadros seguidos de frente que no coinciden. */
  mismatches: number;
  /** Se vio alguna cara. */
  sawFace: boolean;
  /** Hubo algún cuadro de frente que no coincidía. */
  sawMismatch: boolean;
  /** La identidad ya coincidió de frente (el desafío de giro está en marcha o pasó). */
  identified: boolean;
  /** Última distancia medida de frente. */
  lastDistance: number | null;
  outcome: "pending" | "passed" | "failed";
  failure: VerifyFailure | null;
}

export function createVerification(direction: TurnDirection, now: number): VerifyState {
  return {
    liveness: createLiveness(direction, now),
    streak: EMPTY_STREAK,
    mismatches: 0,
    sawFace: false,
    sawMismatch: false,
    identified: false,
    lastDistance: null,
    outcome: "pending",
    failure: null,
  };
}

function failed(state: VerifyState, failure: VerifyFailure): VerifyState {
  return { ...state, outcome: "failed", failure };
}

/** Un paso con el cuadro que acaba de llegar (`null`: no hay cara, o hay más de una). */
export function stepVerification(
  state: VerifyState,
  sample: VerifySample | null,
  now: number,
  config: VerifyConfig = VERIFY_CONFIG,
): VerifyState {
  if (state.outcome !== "pending") return state;
  const phase = state.liveness.phase;
  let next: VerifyState = state;
  let hold = true;

  if (sample) {
    next = { ...next, sawFace: true };
    const centred = Math.abs(sample.yaw) <= config.centre;
    // La identidad solo se mira de frente: de costado el descriptor cambia.
    if (centred && (phase === "centre" || phase === "return")) {
      // `!(a <= b)` y no `a > b`: un NaN nunca coincide.
      const matched = sample.distance <= config.threshold;
      hold = matched;
      const mismatches = matched ? 0 : next.mismatches + 1;
      next = {
        ...next,
        streak: advanceStreak(next.streak, matched, config.centreFrames),
        mismatches,
        sawMismatch: next.sawMismatch || !matched,
        lastDistance: Number.isFinite(sample.distance) ? sample.distance : null,
      };
      if (mismatches >= config.maxMismatches) return failed(next, "no-match");
    }
  } else {
    next = { ...next, streak: EMPTY_STREAK };
  }

  const liveness = stepLiveness(
    next.liveness,
    sample ? { yaw: sample.yaw, hold } : null,
    now,
    config,
  );
  next = { ...next, liveness };

  if (liveness.phase !== phase && phase === "centre" && liveness.phase === "turn") {
    next = { ...next, identified: true, streak: EMPTY_STREAK, mismatches: 0 };
  }
  if (liveness.phase === "passed") return { ...next, outcome: "passed" };
  if (liveness.phase === "failed") {
    const failure = liveness.failure ?? "timeout";
    if (failure === "timeout" && !next.identified) {
      if (!next.sawFace) return failed(next, "no-face");
      if (next.sawMismatch) return failed(next, "no-match");
    }
    if (failure === "timeout" && phase === "return" && next.sawMismatch && next.mismatches > 0) {
      return failed(next, "no-match");
    }
    return failed(next, failure);
  }
  return next;
}

/**
 * Si un fallo cuenta como intento (para el límite): cuando la cara no coincidió, o cuando
 * coincidió pero no pasó la prueba de vida (lo que haría una foto). No ver a nadie no cuenta.
 */
export function countsAsAttempt(state: VerifyState): boolean {
  if (state.outcome !== "failed") return false;
  return state.identified || state.failure === "no-match";
}

/** Avance entre 0 y 1, para el anillo. */
export function verificationProgress(
  state: VerifyState,
  config: VerifyConfig = VERIFY_CONFIG,
): number {
  if (state.outcome === "passed") return 1;
  if (state.outcome === "failed") return 0;
  return livenessProgress(state.liveness, config);
}
