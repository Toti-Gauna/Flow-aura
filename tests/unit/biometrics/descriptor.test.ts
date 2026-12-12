import { describe, expect, it } from "vitest";

import {
  advanceStreak,
  DESCRIPTOR_LENGTH,
  descriptorSpread,
  EMPTY_STREAK,
  euclideanDistance,
  isDescriptor,
  MATCH_FRAMES,
  MATCH_THRESHOLD,
  matchDescriptor,
  meanDescriptor,
  normalizeDescriptor,
  roundDescriptor,
} from "@/lib/biometrics";

/** Descriptor sintético: todo en `base`, con un componente corrido para alejarlo. */
function descriptor(base: number, offset = 0): number[] {
  const values = new Array<number>(DESCRIPTOR_LENGTH).fill(base);
  values[0] = base + offset;
  return values;
}

describe("distancia entre descriptores", () => {
  it("es cero con uno mismo y la euclídea con otro", () => {
    expect(euclideanDistance([1, 2, 3], [1, 2, 3])).toBe(0);
    expect(euclideanDistance([0, 0], [3, 4])).toBe(5);
    expect(euclideanDistance(new Float32Array([0, 0]), [3, 4])).toBe(5);
  });

  it("es simétrica", () => {
    const a = descriptor(0.1, 0.3);
    const b = descriptor(-0.05);
    expect(euclideanDistance(a, b)).toBeCloseTo(euclideanDistance(b, a), 12);
  });

  it("con largos distintos, vacíos o no numéricos no compara: infinito", () => {
    expect(euclideanDistance([1, 2], [1, 2, 3])).toBe(Number.POSITIVE_INFINITY);
    expect(euclideanDistance([], [])).toBe(Number.POSITIVE_INFINITY);
    expect(euclideanDistance([Number.NaN, 0], [0, 0])).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("promedio y normalización", () => {
  it("promedia componente a componente", () => {
    expect(
      meanDescriptor([
        [0, 2],
        [2, 4],
        [4, 6],
      ]),
    ).toEqual([2, 4]);
  });

  it("sin descriptores o con largos distintos no hay promedio", () => {
    expect(meanDescriptor([])).toBeNull();
    expect(meanDescriptor([[1, 2], [1]])).toBeNull();
  });

  it("normaliza a largo 1 y deja el vector nulo como está", () => {
    const unit = normalizeDescriptor([3, 4]);
    expect(unit).toEqual([0.6, 0.8]);
    expect(Math.hypot(...normalizeDescriptor(descriptor(0.07, 0.2)))).toBeCloseTo(1, 10);
    expect(normalizeDescriptor([0, 0])).toEqual([0, 0]);
  });

  it("redondea a 5 decimales para guardar", () => {
    expect(roundDescriptor(new Float32Array([0.123456789, -0.5]))).toEqual([0.12346, -0.5]);
  });
});

describe("descriptor válido", () => {
  it("acepta 128 números finitos", () => {
    expect(isDescriptor(descriptor(0.1))).toBe(true);
    expect(isDescriptor(new Float32Array(descriptor(0.1)))).toBe(true);
  });

  it("rechaza otro largo, NaN, texto, todo ceros y lo que no es una lista", () => {
    expect(isDescriptor(descriptor(0.1).slice(1))).toBe(false);
    expect(isDescriptor([...descriptor(0.1).slice(1), Number.NaN])).toBe(false);
    expect(isDescriptor([...descriptor(0.1).slice(1), "0.1"])).toBe(false);
    expect(isDescriptor(descriptor(0))).toBe(false);
    expect(isDescriptor(null)).toBe(false);
    expect(isDescriptor("cara")).toBe(false);
  });
});

describe("coincidencia con las caras registradas", () => {
  const enrolled = [descriptor(0.1), descriptor(0.1, 0.3), descriptor(0.1, -0.3)];

  it("usa un umbral más estricto que el 0,6 de face-api", () => {
    expect(MATCH_THRESHOLD).toBeLessThanOrEqual(0.5);
    expect(MATCH_FRAMES).toBeGreaterThanOrEqual(3);
  });

  it("vale la registrada más cercana", () => {
    const match = matchDescriptor(descriptor(0.1, 0.32), enrolled);
    expect(match.index).toBe(1);
    expect(match.distance).toBeCloseTo(0.02, 6);
    expect(match.matched).toBe(true);
  });

  it("justo en el umbral coincide; apenas pasado, no", () => {
    const at = (offset: number) => matchDescriptor(descriptor(0, offset), [descriptor(0, 1)]);
    expect(at(1 + MATCH_THRESHOLD).matched).toBe(true);
    expect(at(1 + MATCH_THRESHOLD + 0.01).matched).toBe(false);
  });

  it("otra persona (lejos de todas) no coincide", () => {
    const match = matchDescriptor(descriptor(0.1, 0.9), enrolled);
    expect(match.matched).toBe(false);
    expect(match.distance).toBeCloseTo(0.6, 6);
  });

  it("sin caras registradas nunca coincide", () => {
    expect(matchDescriptor(descriptor(0.1), [])).toEqual({
      distance: Number.POSITIVE_INFINITY,
      index: -1,
      matched: false,
    });
  });

  it("un descriptor roto en la cámara (NaN, ceros) nunca coincide", () => {
    const broken = descriptor(0.1);
    broken[5] = Number.NaN;
    expect(matchDescriptor(broken, enrolled).matched).toBe(false);
    expect(matchDescriptor(descriptor(0), [descriptor(0)]).matched).toBe(false);
  });

  it("un descriptor registrado de otro largo se ignora", () => {
    expect(matchDescriptor(descriptor(0.1), [[0.1, 0.1]]).matched).toBe(false);
  });

  it("mide qué tan distintas son las capturas entre sí", () => {
    expect(descriptorSpread(enrolled)).toBeCloseTo(0.6, 6);
    expect(descriptorSpread([descriptor(0.1)])).toBe(0);
  });
});

describe("acuerdo entre cuadros seguidos", () => {
  it("hace falta la cantidad de cuadros seguidos", () => {
    let streak = EMPTY_STREAK;
    for (let i = 1; i < MATCH_FRAMES; i += 1) {
      streak = advanceStreak(streak, true);
      expect(streak).toEqual({ count: i, confirmed: false });
    }
    expect(advanceStreak(streak, true).confirmed).toBe(true);
  });

  it("un cuadro que no coincide vuelve a cero", () => {
    let streak = advanceStreak(advanceStreak(EMPTY_STREAK, true), true);
    streak = advanceStreak(streak, false);
    expect(streak).toEqual(EMPTY_STREAK);
    expect(advanceStreak(streak, true).confirmed).toBe(false);
  });
});
