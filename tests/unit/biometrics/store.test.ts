import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  BIOMETRIC_ATTEMPTS,
  BIOMETRIC_LOCK_MS,
  biometricAttempts,
  biometricsKey,
  clearBiometrics,
  clearFace,
  clearSigns,
  enrolledMethods,
  loadBiometrics,
  MAX_FACE_DESCRIPTORS,
  recordBiometricFailure,
  resetBiometricAttempts,
  resetBiometricsCache,
  saveFace,
  saveSigns,
  useBiometrics,
} from "@/lib/biometrics";

const MORA = "perfil_mora";
const face = (value: number): number[] => new Array<number>(128).fill(value);

beforeEach(() => {
  window.localStorage.clear();
  resetBiometricsCache();
});

describe("registro por perfil en este dispositivo", () => {
  it("usa una clave por perfil", () => {
    expect(biometricsKey(MORA)).toBe("flow-aura:biometrics:perfil_mora");
  });

  it("sin nada guardado, vacío", () => {
    expect(loadBiometrics(MORA)).toEqual({});
    expect(enrolledMethods(loadBiometrics(MORA))).toEqual([]);
  });

  it("guarda la cara (redondeada) con su fecha", () => {
    expect(saveFace(MORA, [new Float32Array(face(0.123456789)), face(0.2)], 1000)).toBe(true);
    expect(loadBiometrics(MORA)).toEqual({
      face: { descriptors: [face(0.12346), face(0.2)], createdAt: 1000 },
    });
    expect(JSON.parse(window.localStorage.getItem(biometricsKey(MORA)) ?? "null")).toEqual(
      loadBiometrics(MORA),
    );
  });

  it("descarta descriptores inválidos y no guarda si no queda ninguno", () => {
    expect(saveFace(MORA, [[1, 2, 3], face(Number.NaN)])).toBe(false);
    expect(loadBiometrics(MORA)).toEqual({});
    expect(saveFace(MORA, [[1, 2, 3], face(0.1)])).toBe(true);
    expect(loadBiometrics(MORA).face?.descriptors).toHaveLength(1);
  });

  it("guarda como mucho una cantidad acotada de capturas", () => {
    saveFace(
      MORA,
      Array.from({ length: 20 }, (_, i) => face(0.01 * (i + 1))),
    );
    expect(loadBiometrics(MORA).face?.descriptors).toHaveLength(MAX_FACE_DESCRIPTORS);
  });

  it("la cara y las señas conviven y se borran por separado", () => {
    saveFace(MORA, [face(0.1)], 1);
    expect(saveSigns(MORA, { hash: "abc", length: 4 }, 2)).toBe(true);
    expect(loadBiometrics(MORA)).toEqual({
      face: { descriptors: [face(0.1)], createdAt: 1 },
      signs: { hash: "abc", length: 4, createdAt: 2 },
    });
    expect(enrolledMethods(loadBiometrics(MORA))).toEqual(["face", "signs"]);

    clearFace(MORA);
    expect(loadBiometrics(MORA)).toEqual({ signs: { hash: "abc", length: 4, createdAt: 2 } });
    saveFace(MORA, [face(0.3)], 3);
    clearSigns(MORA);
    expect(loadBiometrics(MORA)).toEqual({ face: { descriptors: [face(0.3)], createdAt: 3 } });
  });

  it("al quedar vacío, borra la clave", () => {
    saveSigns(MORA, { hash: "abc", length: 3 });
    clearSigns(MORA);
    expect(window.localStorage.getItem(biometricsKey(MORA))).toBeNull();
  });

  it("no acepta señas sin hash o con un largo inválido", () => {
    expect(saveSigns(MORA, { hash: "", length: 4 })).toBe(false);
    expect(saveSigns(MORA, { hash: "abc", length: 0 })).toBe(false);
    expect(saveSigns(MORA, { hash: "abc", length: 2.5 })).toBe(false);
    expect(loadBiometrics(MORA)).toEqual({});
  });

  it("cada perfil tiene lo suyo", () => {
    saveFace(MORA, [face(0.1)]);
    expect(loadBiometrics("perfil_leo")).toEqual({});
    clearBiometrics("perfil_leo");
    expect(loadBiometrics(MORA).face).toBeDefined();
  });

  it("borrar todo se lleva la cara, las señas y los intentos", () => {
    saveFace(MORA, [face(0.1)]);
    saveSigns(MORA, { hash: "abc", length: 4 });
    recordBiometricFailure(MORA, 0);
    clearBiometrics(MORA);
    expect(loadBiometrics(MORA)).toEqual({});
    expect(biometricAttempts(MORA, 0).failures).toBe(0);
    expect(Object.keys(window.localStorage)).toEqual([]);
  });

  it("lo guardado roto o manipulado se lee como vacío (falla cerrado)", () => {
    for (const raw of [
      "no es json",
      "42",
      "[]",
      JSON.stringify({ face: { descriptors: "x" } }),
      JSON.stringify({ face: { descriptors: [[1, 2]] } }),
      JSON.stringify({ face: { descriptors: [face(0)] } }),
      JSON.stringify({ signs: { hash: 5, length: 4 } }),
    ]) {
      window.localStorage.setItem(biometricsKey(MORA), raw);
      expect(loadBiometrics(MORA)).toEqual({});
    }
  });

  it("devuelve el mismo objeto mientras no cambie lo guardado", () => {
    saveFace(MORA, [face(0.1)]);
    const first = loadBiometrics(MORA);
    expect(loadBiometrics(MORA)).toBe(first);
    saveSigns(MORA, { hash: "abc", length: 4 });
    expect(loadBiometrics(MORA)).not.toBe(first);
  });

  it("el hook se entera de los cambios", () => {
    const { result, rerender } = renderHook(({ id }) => useBiometrics(id), {
      initialProps: { id: MORA as string | null },
    });
    expect(result.current).toEqual({});
    act(() => void saveFace(MORA, [face(0.1)], 5));
    expect(result.current.face?.createdAt).toBe(5);
    act(() => clearBiometrics(MORA));
    expect(result.current).toEqual({});
    rerender({ id: null });
    expect(result.current).toEqual({});
  });
});

describe("límite de intentos", () => {
  it("al quinto fallo hay que esperar un minuto", () => {
    for (let i = 1; i < BIOMETRIC_ATTEMPTS; i += 1) {
      const status = recordBiometricFailure(MORA, 1000);
      expect(status.locked).toBe(false);
      expect(status.remaining).toBe(BIOMETRIC_ATTEMPTS - i);
    }
    const status = recordBiometricFailure(MORA, 1000);
    expect(status).toEqual({
      failures: BIOMETRIC_ATTEMPTS,
      remaining: 0,
      locked: true,
      lockedUntil: 1000 + BIOMETRIC_LOCK_MS,
    });
    expect(biometricAttempts(MORA, 1000 + BIOMETRIC_LOCK_MS - 1).locked).toBe(true);
    expect(biometricAttempts(MORA, 1000 + BIOMETRIC_LOCK_MS).locked).toBe(false);
  });

  it("después de la espera, otro fallo vuelve a bloquear", () => {
    for (let i = 0; i < BIOMETRIC_ATTEMPTS; i += 1) recordBiometricFailure(MORA, 0);
    const later = BIOMETRIC_LOCK_MS + 10;
    expect(biometricAttempts(MORA, later).locked).toBe(false);
    expect(recordBiometricFailure(MORA, later).locked).toBe(true);
  });

  it("un desbloqueo correcto reinicia la cuenta", () => {
    for (let i = 0; i < BIOMETRIC_ATTEMPTS; i += 1) recordBiometricFailure(MORA, 0);
    resetBiometricAttempts(MORA);
    expect(biometricAttempts(MORA, 1)).toEqual({
      failures: 0,
      remaining: BIOMETRIC_ATTEMPTS,
      locked: false,
      lockedUntil: 0,
    });
  });

  it("sobrevive a recargar la página (queda guardado)", () => {
    for (let i = 0; i < BIOMETRIC_ATTEMPTS; i += 1) recordBiometricFailure(MORA, 0);
    resetBiometricsCache();
    expect(biometricAttempts(MORA, 10).locked).toBe(true);
  });

  it("borrar lo guardado sin recargar no saltea el límite", () => {
    for (let i = 0; i < BIOMETRIC_ATTEMPTS; i += 1) recordBiometricFailure(MORA, 0);
    window.localStorage.clear();
    expect(biometricAttempts(MORA, 10).locked).toBe(true);
  });

  it("una hora de bloqueo imposible (reloj cambiado) no bloquea para siempre", () => {
    window.localStorage.setItem(
      "flow-aura:biometrics-attempts:perfil_mora",
      JSON.stringify({ count: 9, until: Number.MAX_SAFE_INTEGER }),
    );
    expect(biometricAttempts(MORA, 5000).lockedUntil).toBe(5000 + BIOMETRIC_LOCK_MS);
  });

  it("es por perfil", () => {
    for (let i = 0; i < BIOMETRIC_ATTEMPTS; i += 1) recordBiometricFailure(MORA, 0);
    expect(biometricAttempts("perfil_leo", 0).locked).toBe(false);
  });
});
