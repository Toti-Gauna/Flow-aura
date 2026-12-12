import { describe, expect, it } from "vitest";

import {
  countsAsAttempt,
  createVerification,
  stepVerification,
  VERIFY_CONFIG,
  verificationProgress,
  type VerifySample,
  type VerifyState,
} from "@/lib/biometrics";

const FRAME_MS = 100;
const OK = 0.35;
const OTHER = 0.8;

function run(samples: readonly (VerifySample | null)[], start?: VerifyState, from = 0) {
  let state = start ?? createVerification("left", 0);
  let now = from;
  for (const sample of samples) {
    now += FRAME_MS;
    state = stepVerification(state, sample, now);
  }
  return { state, now };
}

const repeat = <T>(value: T, times: number): T[] => new Array<T>(times).fill(value);
const front = (distance: number): VerifySample => ({ yaw: 0.02, distance });
const turned = (yaw: number, distance = 0.7): VerifySample => ({ yaw, distance });

describe("verificación: identidad + prueba de vida", () => {
  it("pasa la persona registrada que gira y vuelve", () => {
    const { state } = run([
      ...repeat(front(OK), 3),
      ...repeat(turned(0.45), 2),
      ...repeat(front(OK), 3),
    ]);
    expect(state.outcome).toBe("passed");
    expect(state.identified).toBe(true);
    expect(verificationProgress(state)).toBe(1);
  });

  it("de costado no se exige coincidencia (el descriptor cambia), pero sí al volver", () => {
    const { state } = run([
      ...repeat(front(OK), 3),
      ...repeat(turned(0.45, 0.9), 2),
      ...repeat(front(OK), 2),
    ]);
    expect(state.outcome).toBe("pending");
    expect(state.liveness.phase).toBe("return");
  });

  it("una foto de la persona registrada (coincide, no gira) no pasa y cuenta como intento", () => {
    const { state } = run(repeat(front(OK), 300));
    expect(state.outcome).toBe("failed");
    expect(state.failure).toBe("timeout");
    expect(state.identified).toBe(true);
    expect(countsAsAttempt(state)).toBe(true);
  });

  it("otra persona no pasa aunque gire: falla por identidad", () => {
    const { state } = run([
      ...repeat(front(OTHER), 4),
      ...repeat(turned(0.45), 2),
      ...repeat(front(OTHER), 10),
    ]);
    expect(state.outcome).toBe("failed");
    expect(state.failure).toBe("no-match");
    expect(state.identified).toBe(false);
    expect(countsAsAttempt(state)).toBe(true);
  });

  it("falla por identidad después de varios cuadros seguidos sin coincidir", () => {
    const { state } = run(repeat(front(OTHER), VERIFY_CONFIG.maxMismatches));
    expect(state.failure).toBe("no-match");
    const almost = run(repeat(front(OTHER), VERIFY_CONFIG.maxMismatches - 1));
    expect(almost.state.outcome).toBe("pending");
  });

  it("hacen falta varios cuadros seguidos que coincidan: uno suelto no alcanza", () => {
    const { state } = run([front(OK), front(OTHER), front(OK), front(OK), front(OTHER), front(OK)]);
    expect(state.identified).toBe(false);
    expect(state.liveness.phase).toBe("centre");
  });

  it("cambiar de cara durante el giro no sirve: al volver tiene que ser la registrada", () => {
    const { state } = run([
      ...repeat(front(OK), 3),
      ...repeat(turned(0.45), 2),
      ...repeat(front(OTHER), VERIFY_CONFIG.maxMismatches),
    ]);
    expect(state.outcome).toBe("failed");
    expect(state.failure).toBe("no-match");
    expect(countsAsAttempt(state)).toBe(true);
  });

  it("girar para el otro lado falla y cuenta", () => {
    const { state } = run([...repeat(front(OK), 3), ...repeat(turned(-0.45), 2)]);
    expect(state.failure).toBe("wrong-direction");
    expect(countsAsAttempt(state)).toBe(true);
  });

  it("si no hay nadie, falla sin contar como intento", () => {
    const { state } = run(repeat(null, VERIFY_CONFIG.centreTimeoutMs / FRAME_MS + 2));
    expect(state.outcome).toBe("failed");
    expect(state.failure).toBe("no-face");
    expect(countsAsAttempt(state)).toBe(false);
  });

  it("alguien que nunca se pone de frente: se acaba el tiempo, sin contar", () => {
    const { state } = run(repeat(turned(0.25, OK), VERIFY_CONFIG.centreTimeoutMs / FRAME_MS + 2));
    expect(state.failure).toBe("timeout");
    expect(countsAsAttempt(state)).toBe(false);
  });

  it("una distancia rota (NaN, infinito) nunca coincide", () => {
    for (const distance of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const { state } = run(repeat(front(distance), VERIFY_CONFIG.maxMismatches));
      expect(state.failure).toBe("no-match");
      expect(state.lastDistance).toBeNull();
    }
  });

  it("justo en el umbral coincide", () => {
    const { state } = run(repeat(front(VERIFY_CONFIG.threshold), 3));
    expect(state.identified).toBe(true);
  });

  it("terminada, no cambia más (no se puede pasar después de fallar)", () => {
    const { state, now } = run(repeat(front(OTHER), VERIFY_CONFIG.maxMismatches));
    const after = run(
      [...repeat(front(OK), 3), ...repeat(turned(0.45), 2), ...repeat(front(OK), 3)],
      state,
      now,
    );
    expect(after.state).toBe(state);
  });

  it("guarda la última distancia medida de frente", () => {
    const { state } = run([front(0.31)]);
    expect(state.lastDistance).toBe(0.31);
  });
});
