import { describe, expect, it } from "vitest";

import {
  createLiveness,
  estimateYaw,
  LIVENESS_CONFIG,
  livenessProgress,
  pickDirection,
  stepLiveness,
  type LivenessState,
  type TurnDirection,
} from "@/lib/biometrics";

import { faceLandmarks } from "./helpers";

const FRAME_MS = 100;

/** Pasa una serie de giros (o `null`: sin cara), un cuadro cada 100 ms. */
function run(
  direction: TurnDirection,
  yaws: readonly (number | null)[],
  start: LivenessState = createLiveness(direction, 0),
  from = 0,
): { state: LivenessState; now: number } {
  let state = start;
  let now = from;
  for (const yaw of yaws) {
    now += FRAME_MS;
    state = stepLiveness(state, yaw === null ? null : { yaw }, now);
  }
  return { state, now };
}

const repeat = <T>(value: T, times: number): T[] => new Array<T>(times).fill(value);

describe("giro de la cabeza con los 68 puntos", () => {
  it("de frente da cero", () => {
    expect(estimateYaw(faceLandmarks(0))).toBeCloseTo(0, 6);
  });

  it("es positivo cuando la persona gira a su izquierda y negativo a su derecha", () => {
    expect(estimateYaw(faceLandmarks(0.5))).toBeCloseTo(0.5, 6);
    expect(estimateYaw(faceLandmarks(-0.5))).toBeCloseTo(-0.5, 6);
  });

  it("no cambia si la cara se corre o cambia de tamaño (una foto que se mueve)", () => {
    for (const [centre, width] of [
      [0.2, 0.3],
      [0.8, 0.3],
      [0.5, 0.1],
      [0.5, 0.6],
    ] as const) {
      expect(estimateYaw(faceLandmarks(0, centre, width))).toBeCloseTo(0, 6);
      expect(estimateYaw(faceLandmarks(0.4, centre, width))).toBeCloseTo(0.4, 6);
    }
  });

  it("no cambia si la imagen se achica en horizontal (una foto que se inclina)", () => {
    const squeezed = faceLandmarks(0).map((point) => ({
      x: 0.5 + (point.x - 0.5) * 0.5,
      y: point.y,
    }));
    expect(estimateYaw(squeezed)).toBeCloseTo(0, 6);
  });

  it("queda entre -1 y 1", () => {
    expect(estimateYaw(faceLandmarks(3))).toBe(1);
    expect(estimateYaw(faceLandmarks(-3))).toBe(-1);
  });

  it("sin puntos suficientes o con un contorno sin ancho, no hay giro", () => {
    expect(estimateYaw([])).toBeNull();
    expect(estimateYaw(faceLandmarks(0).slice(0, 40))).toBeNull();
    expect(estimateYaw(faceLandmarks(0, 0.5, 0))).toBeNull();
    const broken = faceLandmarks(0);
    broken[30] = { x: Number.NaN, y: 0 };
    expect(estimateYaw(broken)).toBeNull();
  });
});

describe("lado del desafío", () => {
  it("sale al azar entre izquierda y derecha", () => {
    expect(pickDirection(() => 0.1)).toBe("left");
    expect(pickDirection(() => 0.9)).toBe("right");
  });
});

describe("desafío de giro", () => {
  it("pasa: de frente, giro al lado pedido y vuelta al centro", () => {
    for (const direction of ["left", "right"] as const) {
      const sign = direction === "left" ? 1 : -1;
      const { state } = run(direction, [
        ...repeat(0.02, 3),
        0.15 * sign,
        ...repeat(0.4 * sign, 2),
        0.2 * sign,
        ...repeat(0.03, 3),
      ]);
      expect(state.phase).toBe("passed");
      expect(state.failure).toBeNull();
    }
  });

  it("recorre las etapas en orden", () => {
    let { state, now } = run("left", repeat(0, 2));
    expect(state.phase).toBe("centre");
    ({ state, now } = run("left", [0], state, now));
    expect(state.phase).toBe("turn");
    ({ state, now } = run("left", [0.5], state, now));
    expect(state.phase).toBe("turn");
    ({ state, now } = run("left", [0.5], state, now));
    expect(state.phase).toBe("return");
    ({ state } = run("left", repeat(0, 3), state, now));
    expect(state.phase).toBe("passed");
  });

  it("una imagen quieta (foto) nunca pasa: se acaba el tiempo del giro", () => {
    const frames =
      Math.ceil((LIVENESS_CONFIG.centreTimeoutMs + LIVENESS_CONFIG.turnTimeoutMs) / FRAME_MS) + 10;
    const { state } = run("left", repeat(0.01, frames));
    expect(state.phase).toBe("failed");
    expect(state.failure).toBe("timeout");
  });

  it("una foto que se sacude un poco tampoco pasa", () => {
    const wobble = Array.from({ length: 300 }, (_, i) => Math.sin(i / 3) * 0.2);
    const { state } = run("right", wobble);
    expect(state.phase).toBe("failed");
    expect(state.failure).toBe("timeout");
  });

  it("girar para el otro lado falla", () => {
    const { state } = run("left", [...repeat(0, 3), ...repeat(-0.5, 2)]);
    expect(state.phase).toBe("failed");
    expect(state.failure).toBe("wrong-direction");
  });

  it("un solo cuadro girado no alcanza (ni para pasar ni para fallar)", () => {
    const { state } = run("left", [...repeat(0, 3), 0.5, 0, -0.5, 0, 0.5, 0]);
    expect(state.phase).toBe("turn");
  });

  it("si la cara desaparece en pleno desafío, falla", () => {
    const lost = Math.ceil(LIVENESS_CONFIG.lostMs / FRAME_MS) + 1;
    const { state } = run("left", [...repeat(0, 3), ...repeat(null, lost)]);
    expect(state.phase).toBe("failed");
    expect(state.failure).toBe("face-lost");
  });

  it("perder la cara un instante durante el giro se tolera", () => {
    const { state } = run("left", [
      ...repeat(0, 3),
      null,
      null,
      ...repeat(0.5, 2),
      null,
      ...repeat(0, 3),
    ]);
    expect(state.phase).toBe("passed");
  });

  it("antes de empezar se puede salir de cuadro: solo vuelve a contar", () => {
    const { state } = run("left", [0, 0, ...repeat(null, 30), 0, 0]);
    expect(state.phase).toBe("centre");
    expect(state.frames).toBe(2);
  });

  it("sin nadie enfrente, se acaba el tiempo", () => {
    const { state } = run("left", repeat(null, LIVENESS_CONFIG.centreTimeoutMs / FRAME_MS + 2));
    expect(state.failure).toBe("timeout");
  });

  it("al volver hay que quedarse de frente: seguir girado no pasa", () => {
    const frames = LIVENESS_CONFIG.returnTimeoutMs / FRAME_MS + 2;
    const { state } = run("left", [...repeat(0, 3), ...repeat(0.5, 2), ...repeat(0.5, frames)]);
    expect(state.failure).toBe("timeout");
  });

  it("en un dispositivo lento (un cuadro cada 3 s) el tiempo no vence antes de poder pasar", () => {
    let state = createLiveness("right", 0);
    let now = 0;
    for (const yaw of [0, 0, 0, -0.2, -0.5, -0.5, -0.2, 0, 0, 0]) {
      now += 3_000;
      state = stepLiveness(state, { yaw }, now);
    }
    expect(state.phase).toBe("passed");
  });

  it("lento o no, una imagen quieta termina venciendo (hacen falta el tiempo y los cuadros)", () => {
    let state = createLiveness("left", 0);
    let now = 0;
    for (let i = 0; i < 3 + LIVENESS_CONFIG.turnMinFrames; i += 1) {
      now += 3_000;
      state = stepLiveness(state, { yaw: 0 }, now);
      expect(state.phase).not.toBe("passed");
    }
    expect(state.phase).toBe("turn");
    state = stepLiveness(state, { yaw: 0 }, now + 3_000);
    expect(state.failure).toBe("timeout");
  });

  it("en un dispositivo lento, un solo cuadro sin cara no corta el desafío", () => {
    let state = createLiveness("left", 0);
    let now = 0;
    const frames: (number | null)[] = [0, 0, 0, null, 0.5, 0.5, null, null, 0, 0, 0];
    for (const yaw of frames) {
      now += 3_000;
      state = stepLiveness(state, yaw === null ? null : { yaw }, now);
    }
    expect(state.phase).toBe("passed");
    // Pero varios seguidos, sí.
    state = createLiveness("left", 0);
    now = 0;
    for (const yaw of [0, 0, 0, null, null, null]) {
      now += 3_000;
      state = stepLiveness(state, yaw === null ? null : { yaw }, now);
    }
    expect(state.failure).toBe("face-lost");
  });

  it("los cuadros marcados como no válidos no sostienen el centro", () => {
    let state = createLiveness("left", 0);
    for (let i = 1; i <= 10; i += 1) state = stepLiveness(state, { yaw: 0, hold: false }, i * 100);
    expect(state.phase).toBe("centre");
    expect(state.frames).toBe(0);
  });

  it("un giro no finito cuenta como no ver la cara", () => {
    const state = stepLiveness(createLiveness("left", 0), { yaw: Number.NaN }, 100);
    expect(state.frames).toBe(0);
    expect(state.phase).toBe("centre");
  });

  it("terminado, no cambia más", () => {
    const { state, now } = run("left", [...repeat(0, 3), ...repeat(-0.5, 2)]);
    expect(stepLiveness(state, { yaw: 0.5 }, now + 100)).toBe(state);
  });

  it("el avance va de 0 a 1", () => {
    let { state, now } = run("left", []);
    expect(livenessProgress(state)).toBe(0);
    ({ state, now } = run("left", repeat(0, 3), state, now));
    expect(livenessProgress(state)).toBeCloseTo(1 / 3, 6);
    ({ state, now } = run("left", repeat(0.5, 2), state, now));
    expect(livenessProgress(state)).toBeCloseTo(2 / 3, 6);
    ({ state } = run("left", repeat(0, 3), state, now));
    expect(livenessProgress(state)).toBe(1);
  });
});
