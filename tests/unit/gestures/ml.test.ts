import { describe, expect, it } from "vitest";

import {
  CalibrationSession,
  CATCH_BEST_KEY,
  CatchGame,
  classifyPose,
  classifySign,
  EMBEDDING_SIZE,
  encodeSigns,
  fingerExtension,
  geometricScores,
  handEmbedding,
  loadCatchBest,
  loadPersonalModel,
  MODEL_KEY,
  nearFrameEdge,
  PersonalModel,
  PoseEstimator,
  saveCatchBest,
  savePersonalModel,
  SignReader,
  withSensitivity,
  type CatchOrb,
  type HandLandmarks,
  type Point,
  type Sign,
} from "@/lib/gestures";

import { hand, type Shape } from "./synthetic-hand";

/** Mano con los cuatro dedos doblados `angle` grados en el nudillo medio (ni abierta ni puño). */
function bent(angle: number): HandLandmarks {
  const size = 0.1;
  const at = ([lx, ly]: readonly [number, number]): Point => ({
    x: 0.5 + lx * size,
    y: 0.5 + ly * size,
  });
  const points = (
    [
      [0, 1],
      [-0.4, 0.7],
      [-0.55, 0.5],
      [-0.5, 0.3],
      [-0.3, 0.2],
    ] as const
  ).map(at);
  const a = (angle * Math.PI) / 180;
  for (const [mx, my] of [
    [-0.35, 0.05],
    [0, 0],
    [0.3, 0.05],
    [0.55, 0.15],
  ] as const) {
    const pip = [mx, my - 0.5] as const;
    const reach = (length: number) =>
      [pip[0] + Math.sin(a) * length, pip[1] - Math.cos(a) * length] as const;
    points.push(at([mx, my]), at(pip), at(reach(0.3)), at(reach(0.55)));
  }
  return points;
}

const OPEN = hand();
const FIST = hand({ up: [false, false, false, false, false] });
const POINT = hand({ up: [false, true, false, false, false] });
const PINCH = hand({ pinch: true });

describe("rasgos de la mano", () => {
  it("dice qué dedos están estirados", () => {
    expect(fingerExtension(OPEN).every((value) => value > 0.9)).toBe(true);
    expect(fingerExtension(FIST).every((value) => value < 0.1)).toBe(true);
    const [thumb, index, middle] = fingerExtension(POINT);
    expect([thumb, middle].every((value) => value < 0.1)).toBe(true);
    expect(index).toBeGreaterThan(0.9);
  });

  it("con los puntos 3D, la mano inclinada hacia la cámara sigue abierta", () => {
    const tilted = hand({ pitch: 60 });
    // En la imagen se ve acortada; en 3D los dedos siguen derechos.
    expect(classifyPose(tilted, tilted)).toBe("open");
    expect(fingerExtension(tilted, tilted).every((value) => value > 0.9)).toBe(true);
  });

  it("el vector de la mano no cambia con el lugar, el tamaño, el giro ni la otra mano", () => {
    const base = handEmbedding(OPEN) as number[];
    expect(base).toHaveLength(EMBEDDING_SIZE);
    const moved = handEmbedding(hand({ x: 0.2, y: 0.7, size: 0.23, roll: 40 })) as number[];
    const mirrored = handEmbedding(OPEN.map((point) => ({ ...point, x: 1 - point.x }))) as number[];
    for (const other of [moved, mirrored]) {
      other.forEach((value, i) => expect(value).toBeCloseTo(base[i] as number, 5));
    }
    expect(handEmbedding(OPEN.slice(0, 5))).toBeNull();
  });

  it("avisa cuando la mano se sale del cuadro", () => {
    expect(nearFrameEdge(OPEN)).toBe(false);
    expect(nearFrameEdge(hand({ y: 0.93 }))).toBe(true);
    expect(nearFrameEdge(hand({ x: 0.02 }))).toBe(true);
  });
});

describe("clasificador de poses", () => {
  it("la geometría puntúa cada pose", () => {
    expect(geometricScores(OPEN).open).toBeGreaterThan(0.9);
    expect(geometricScores(FIST).fist).toBeGreaterThan(0.9);
    expect(geometricScores(POINT).point).toBeGreaterThan(0.9);
    expect(geometricScores(PINCH).pinch).toBeGreaterThan(0.9);
    expect(classifyPose(PINCH)).toBe("pinch");
    expect(classifyPose(hand({ up: [false, true, true, false, false] }))).toBe("none");
  });

  it("un cuadro raro no cambia la pose; dos seguidos, sí", () => {
    const estimator = new PoseEstimator();
    for (let i = 0; i < 5; i++) estimator.update(OPEN);
    expect(estimator.pose).toBe("open");
    expect(estimator.update(FIST)).toBe("open");
    expect(estimator.update(OPEN)).toBe("open");
    estimator.update(FIST);
    expect(estimator.update(FIST)).toBe("fist");
  });

  it("la pinza no parpadea en el borde: cuesta más soltarla que hacerla", () => {
    // Una separación que queda entre "entrar" y "salir".
    const almost = hand();
    const thumb = almost[4] as Point;
    const index = almost[8] as Point;
    const between = almost.map((point, i) =>
      i === 4 ? { ...point, x: index.x - 0.037, y: index.y } : point,
    );
    expect(thumb).toBeDefined();
    const fresh = new PoseEstimator();
    for (let i = 0; i < 6; i++) fresh.update(between);
    expect(fresh.pose).not.toBe("pinch");
    const pinching = new PoseEstimator();
    const touching = almost.map((point, i) => (i === 4 ? { ...index, x: index.x - 0.005 } : point));
    for (let i = 0; i < 6; i++) pinching.update(touching);
    expect(pinching.pose).toBe("pinch");
    for (let i = 0; i < 6; i++) pinching.update(between);
    expect(pinching.pose).toBe("pinch");
    for (let i = 0; i < 6; i++) pinching.update(OPEN);
    expect(pinching.pose).toBe("open");
  });

  it("la red de gestos desempata cuando la geometría duda", () => {
    // Dedos a medio cerrar: por geometría no es nada claro.
    const half = bent(95);
    expect(classifyPose(half)).toBe("none");
    const alone = new PoseEstimator();
    const helped = new PoseEstimator();
    for (let i = 0; i < 8; i++) {
      alone.update(half);
      helped.update(half, undefined, { name: "Closed_Fist", score: 0.95 });
    }
    expect(alone.pose).toBe("none");
    expect(helped.pose).toBe("fist");
    // Una categoría que la app no usa no inventa una pose.
    const victory = new PoseEstimator();
    for (let i = 0; i < 4; i++) victory.update(OPEN, undefined, { name: "Victory", score: 0.4 });
    expect(victory.pose).toBe("open");
  });

  it("el modelo personal aprende la mano de cada uno con pocas muestras", () => {
    const model = new PersonalModel();
    expect(model.trained).toBe(false);
    expect(model.classify(handEmbedding(OPEN) as number[])).toBeNull();
    // Esta persona hace la pinza distinto de lo que espera la geometría: el pulgar toca el
    // costado del índice a la altura del nudillo, lejos de la punta.
    const lazyPinch = (seed: number) => {
      const base = hand({ noise: 0.04, seed });
      const side = base[6] as Point;
      return base.map((point, i) => (i === 4 ? { ...side, x: side.x - 0.012 } : point));
    };
    expect(classifyPose(lazyPinch(99))).not.toBe("pinch");
    for (let seed = 1; seed <= 12; seed++) {
      model.add("pinch", handEmbedding(lazyPinch(seed)) as number[]);
      model.add("open", handEmbedding(hand({ noise: 0.04, seed })) as number[]);
      model.add(
        "fist",
        handEmbedding(
          hand({ up: [false, false, false, false, false], noise: 0.04, seed }),
        ) as number[],
      );
    }
    expect(model.trained).toBe(true);
    const scores = model.classify(handEmbedding(lazyPinch(99)) as number[]);
    expect(scores?.pinch).toBeGreaterThan(0.6);
    // Con el modelo, el estimador la toma como pinza.
    const estimator = new PoseEstimator({ model });
    for (let i = 0; i < 8; i++) estimator.update(lazyPinch(200 + i));
    expect(estimator.pose).toBe("pinch");
    // Y no rompe lo que ya andaba.
    estimator.reset();
    for (let i = 0; i < 8; i++) estimator.update(hand({ noise: 0.04, seed: 300 + i }));
    expect(estimator.pose).toBe("open");
    // Una mano que no se parece a nada aprendido: no opina.
    const weird = (handEmbedding(OPEN) as number[]).map((value) => value * 4);
    expect(model.classify(weird)).toBeNull();
  });

  it("guarda pocas muestras por pose y se guarda en el dispositivo", () => {
    const model = new PersonalModel();
    for (let seed = 1; seed <= 60; seed++) {
      model.add("open", handEmbedding(hand({ noise: 0.03, seed })) as number[]);
    }
    expect(model.count("open")).toBe(24);
    model.add("fist", handEmbedding(FIST) as number[]);
    savePersonalModel(model);
    const loaded = loadPersonalModel();
    expect(loaded?.size).toBe(25);
    window.localStorage.setItem(MODEL_KEY, "{roto");
    expect(loadPersonalModel()).toBeNull();
    window.localStorage.setItem(MODEL_KEY, JSON.stringify([{ pose: "volar", vector: [1] }]));
    expect(loadPersonalModel()).toBeNull();
    window.localStorage.removeItem(MODEL_KEY);
  });

  it("el tutorial junta muestras de las poses que pide", () => {
    const session = new CalibrationSession();
    for (let i = 0; i < 40; i++) session.update([hand({ noise: 0.02, seed: i + 1 })], i * 33);
    expect(session.learned.count("open")).toBeGreaterThan(5);
    expect(session.learned.count("fist")).toBe(0);
  });

  it("la sensibilidad escala los umbrales", () => {
    const base = { swipeX: 0.1, swipeY: 0.06, tilt: 20 };
    expect(withSensitivity(base, "normal")).toEqual(base);
    expect(withSensitivity(base, "calm").tilt).toBeCloseTo(26);
    expect(withSensitivity(base, "quick").swipeX).toBeCloseTo(0.08);
  });
});

describe("señas", () => {
  const shapes: Record<Exclude<Sign, "ok">, Shape> = {
    fist: [false, false, false, false, false],
    one: [false, true, false, false, false],
    peace: [false, true, true, false, false],
    three: [false, true, true, true, false],
    four: [false, true, true, true, true],
    open: [true, true, true, true, true],
    thumb: [true, false, false, false, false],
    rock: [false, true, false, false, true],
    call: [true, false, false, false, true],
    ele: [true, true, false, false, false],
  };

  it("reconoce cada seña del alfabeto, también girada, inclinada o con ruido", () => {
    for (const [sign, up] of Object.entries(shapes)) {
      expect(classifySign(hand({ up }))).toBe(sign);
      const hard = hand({ up, roll: 25, pitch: 35, size: 0.18, noise: 0.03, seed: 7 });
      expect(classifySign(hard, hard)).toBe(sign);
    }
    expect(classifySign(PINCH)).toBe("ok");
    expect(classifySign(OPEN.slice(0, 8))).toBeNull();
    // Dedos a medio camino: ninguna.
    expect(classifySign(bent(95))).toBeNull();
  });

  it("una seña cuenta al sostenerla, una sola vez hasta soltarla", () => {
    const reader = new SignReader({ holdMs: 600 });
    const feed = (sign: Sign | null, frames: number, start: number) =>
      Array.from({ length: frames }, (_, i) => reader.update(sign, start + i * 33)).filter(Boolean);
    // Pasar por una seña sin sostenerla no cuenta.
    expect(feed("peace", 6, 0)).toEqual([]);
    expect(feed("fist", 25, 300)).toEqual(["fist"]);
    expect(reader.state).toMatchObject({ sign: "fist", progress: 1, armed: false });
    // Sigue sostenida: no repite.
    expect(feed("fist", 30, 1200)).toEqual([]);
    // Un parpadeo del modelo no la suelta.
    expect(feed(null, 2, 2300)).toEqual([]);
    expect(feed("fist", 30, 2400)).toEqual([]);
    // Soltar y volver a hacerla: cuenta otra vez (la misma seña puede ir repetida).
    expect(feed("open", 4, 3500)).toEqual([]);
    expect(feed("fist", 25, 3700)).toEqual(["fist"]);
    expect(feed("open", 25, 4600)).toEqual(["open"]);
    expect(encodeSigns(["fist", "fist", "open"])).toBe("fist>fist>open");
  });
});

describe("señas con la ayuda de la red de gestos", () => {
  it("la red desempata el pulgar arriba que la geometría ve como puño", () => {
    const fist = hand({ up: [false, false, false, false, false] });
    expect(classifySign(fist)).toBe("fist");
    expect(classifySign(fist, undefined, { name: "Thumb_Up", score: 0.9 })).toBe("thumb");
    // Con poca confianza, o si la geometría ve otra seña clara, manda la geometría.
    expect(classifySign(fist, undefined, { name: "Thumb_Up", score: 0.3 })).toBe("fist");
    const peace = hand({ up: [false, true, true, false, false] });
    expect(classifySign(peace, undefined, { name: "Thumb_Up", score: 0.9 })).toBe("peace");
  });
});

describe("atrapá el aura", () => {
  /** Azar fijo: siempre la misma partida. */
  function seeded(seed = 7) {
    let state = seed;
    return () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
  }

  it("mantiene auras en pantalla, separadas y lejos de los bordes", () => {
    const game = new CatchGame({ random: seeded() });
    game.update(null, 0);
    const { orbs } = game.state;
    expect(orbs).toHaveLength(3);
    for (const orb of orbs) {
      expect(orb.x).toBeGreaterThanOrEqual(0.12);
      expect(orb.x).toBeLessThanOrEqual(0.88);
      expect(orb.y).toBeGreaterThanOrEqual(0.2);
      expect(orb.y).toBeLessThanOrEqual(0.72);
    }
  });

  it("la pinza sobre un aura la atrapa y el combo multiplica; errar lo corta", () => {
    const game = new CatchGame({ random: seeded() });
    game.update(null, 0);
    const first = game.state.orbs[0] as CatchOrb;
    expect(game.update({ x: first.x + 0.01, y: first.y }, 100)).toEqual([
      { type: "caught", orb: first, points: 10, combo: 1 },
    ]);
    const second = game.state.orbs[0] as CatchOrb;
    const [caught] = game.update({ x: second.x, y: second.y }, 200);
    expect(caught).toMatchObject({ type: "caught", points: 20, combo: 2 });
    expect(game.state.score).toBe(30);
    // Siempre hay tres: aparece otra.
    expect(game.state.orbs).toHaveLength(3);
    // Pinza en el aire: se corta el combo.
    const far = { x: 0.01, y: 0.99 };
    expect(game.update(far, 300)).toEqual([{ type: "missed" }]);
    expect(game.state.combo).toBe(0);
  });

  it("un aura que nadie atrapa se vence y corta el combo; al final avisa el puntaje", () => {
    const game = new CatchGame({ random: seeded(), durationMs: 10_000, lifeMs: 2000 });
    game.update(null, 0);
    const orb = game.state.orbs[0] as CatchOrb;
    game.update({ x: orb.x, y: orb.y }, 50);
    const expired = game.update(null, 2100);
    expect(expired.filter((event) => event.type === "expired").length).toBeGreaterThanOrEqual(2);
    expect(game.state.combo).toBe(0);
    expect(game.state.remaining).toBe(7900);
    expect(game.update(null, 10_000)).toEqual([{ type: "over", score: 10 }]);
    expect(game.state.over).toBe(true);
    expect(game.update({ x: 0.5, y: 0.5 }, 10_100)).toEqual([]);
  });

  it("guarda el mejor puntaje", () => {
    window.localStorage.removeItem(CATCH_BEST_KEY);
    expect(loadCatchBest()).toBe(0);
    expect(saveCatchBest(120)).toBe(120);
    expect(saveCatchBest(80)).toBe(120);
    expect(loadCatchBest()).toBe(120);
    window.localStorage.removeItem(CATCH_BEST_KEY);
  });
});
