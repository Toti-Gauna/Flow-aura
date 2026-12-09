import { describe, expect, it } from "vitest";

import {
  CALIBRATION_KEY,
  CalibrationSession,
  classifyPose,
  DEFAULT_TILT,
  FIST_HOLD_MS,
  GestureTracker,
  handPitch,
  loadCalibration,
  OneEuroFilter,
  pickInDirection,
  pointerAnchor,
  PointerTracker,
  SwipeMeter,
  thresholdsFrom,
  THRESHOLD_LIMITS,
  TiltDetector,
  TiltMeter,
  toCameraSpace,
  toScreen,
  type Box,
  type GestureEvent,
  type HandLandmarks,
  type Point,
} from "@/lib/gestures";

type Finger = "up" | "down";

interface HandSpec {
  x?: number;
  y?: number;
  size?: number;
  fingers?: [Finger, Finger, Finger, Finger];
  pinch?: boolean;
  /**
   * Inclinación (grados, sobre la muñeca): positiva con las puntas hacia la cámara. Con ella
   * la mano trae profundidad (`z`); sin ella, no (como antes de medir la inclinación).
   */
  pitch?: number;
}

/**
 * Mano sintética en coordenadas de imagen (y hacia abajo), con los dedos hacia arriba. La
 * base del dedo medio está en (x, y) y la muñeca, `size` más abajo.
 */
function hand({
  x = 0.5,
  y = 0.5,
  size = 0.1,
  fingers = ["up", "up", "up", "up"],
  pinch = false,
  pitch,
}: HandSpec = {}): HandLandmarks {
  const p = (dx: number, dy: number): Point => ({ x: x + dx * size, y: y + dy * size });
  const mcps: [number, number][] = [
    [-0.35, 0.05],
    [0, 0],
    [0.3, 0.05],
    [0.55, 0.15],
  ];
  const points: Point[] = [p(0, 1), p(-0.4, 0.7), p(-0.6, 0.5), p(-0.75, 0.3), p(-0.85, 0.1)];
  mcps.forEach(([mx, my], i) => {
    const up = fingers[i] === "up";
    points.push(
      p(mx, my),
      p(mx, my + (up ? -0.5 : -0.35)),
      p(mx, my + (up ? -0.8 : -0.1)),
      p(mx, my + (up ? -1.05 : 0.25)),
    );
  });
  if (pinch) points[4] = { ...(points[8] as Point), x: (points[8] as Point).x + 0.005 };
  if (pitch === undefined) return points;
  // Gira la mano sobre la muñeca en el plano vertical (y, z): las puntas van hacia la cámara.
  const wrist = points[0] as Point;
  const angle = (pitch * Math.PI) / 180;
  return points.map((point) => {
    const dy = point.y - wrist.y;
    return { x: point.x, y: wrist.y + dy * Math.cos(angle), z: dy * Math.sin(angle) };
  });
}

const OPEN = hand();
const FIST = hand({ fingers: ["down", "down", "down", "down"] });

/** Corre una secuencia de cuadros (cada 33 ms) y junta los gestos. */
function run(
  tracker: GestureTracker,
  frames: HandLandmarks[][],
  start = 0,
  aspect = 1,
): GestureEvent[] {
  return frames.flatMap((hands, i) => tracker.update(hands, start + i * 33, aspect));
}

/** Cuadros de una mano abierta yendo de `from` a `to` (coordenadas de imagen). */
function slide(
  from: [number, number],
  to: [number, number],
  steps = 6,
  extra?: Partial<HandSpec>,
): HandLandmarks[][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps;
    return [
      hand({ x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k, ...extra }),
    ];
  });
}

describe("classifyPose", () => {
  it("reconoce mano abierta, puño, pinza e índice", () => {
    expect(classifyPose(OPEN)).toBe("open");
    expect(classifyPose(FIST)).toBe("fist");
    expect(classifyPose(hand({ pinch: true, fingers: ["up", "up", "up", "up"] }))).toBe("pinch");
    expect(classifyPose(hand({ fingers: ["up", "down", "down", "down"] }))).toBe("point");
  });

  it("otras formas o manos incompletas no son ninguna pose", () => {
    expect(classifyPose(hand({ fingers: ["up", "up", "down", "down"] }))).toBe("none");
    expect(classifyPose(OPEN.slice(0, 10))).toBe("none");
  });

  it("no depende del tamaño de la mano en la imagen", () => {
    expect(classifyPose(hand({ size: 0.04 }))).toBe("open");
    expect(classifyPose(hand({ size: 0.3, fingers: ["down", "down", "down", "down"] }))).toBe(
      "fist",
    );
  });
});

describe("GestureTracker", () => {
  it("deslizar la mano abierta mueve el foco (la imagen llega sin espejar)", () => {
    const tracker = new GestureTracker();
    // Hacia la derecha de quien está frente a la cámara: la x de la imagen baja.
    const events = run(tracker, [
      ...slide([0.7, 0.5], [0.7, 0.5], 3),
      ...slide([0.7, 0.5], [0.45, 0.5]),
    ]);
    expect(events).toEqual([{ type: "move", direction: "right" }]);
  });

  it("detecta las cuatro direcciones", () => {
    const cases: [[number, number], [number, number], string][] = [
      [[0.3, 0.5], [0.55, 0.5], "left"],
      [[0.5, 0.3], [0.5, 0.55], "down"],
      [[0.5, 0.7], [0.5, 0.45], "up"],
    ];
    for (const [from, to, direction] of cases) {
      const tracker = new GestureTracker();
      const events = run(tracker, [...slide(from, from, 3), ...slide(from, to)]);
      expect(events).toEqual([{ type: "move", direction }]);
    }
  });

  it("un movimiento lento o corto no cuenta", () => {
    const tracker = new GestureTracker();
    expect(run(tracker, slide([0.7, 0.5], [0.45, 0.5], 40))).toEqual([]);
    expect(run(new GestureTracker(), slide([0.5, 0.5], [0.45, 0.5]))).toEqual([]);
  });

  it("la mano que vuelve a su lugar no dispara el gesto contrario", () => {
    const tracker = new GestureTracker();
    const out = slide([0.7, 0.5], [0.45, 0.5]);
    const back = slide([0.45, 0.5], [0.7, 0.5]);
    const events = run(tracker, [...slide([0.7, 0.5], [0.7, 0.5], 3), ...out, ...back]);
    expect(events).toEqual([{ type: "move", direction: "right" }]);
  });

  it("dos deslizamientos seguidos en el mismo sentido cuentan dos veces", () => {
    const tracker = new GestureTracker();
    const hold = (x: number, n: number) => slide([x, 0.5], [x, 0.5], n);
    const events = run(tracker, [
      ...hold(0.8, 3),
      ...slide([0.8, 0.5], [0.6, 0.5]),
      ...hold(0.6, 14),
      ...slide([0.6, 0.5], [0.4, 0.5]),
    ]);
    expect(events).toEqual([
      { type: "move", direction: "right" },
      { type: "move", direction: "right" },
    ]);
  });

  it("la pinza selecciona una vez hasta soltarla", () => {
    const tracker = new GestureTracker();
    const pinch = [hand({ pinch: true })];
    const events = run(tracker, [
      [OPEN],
      pinch,
      pinch,
      pinch,
      pinch,
      pinch,
      [OPEN],
      [OPEN],
      [OPEN],
      pinch,
      pinch,
      pinch,
    ]);
    expect(events).toEqual([{ type: "select" }, { type: "select" }]);
  });

  it("el puño sostenido y quieto vuelve, una sola vez, con el avance a la vista", () => {
    const tracker = new GestureTracker();
    const short = run(
      tracker,
      Array.from({ length: 15 }, () => [FIST]),
    );
    expect(short).toEqual([]);
    expect(tracker.state.hold).toBeGreaterThan(0.3);
    expect(tracker.state.hold).toBeLessThan(1);
    const frames = Math.ceil(FIST_HOLD_MS / 33) + 10;
    const held = run(
      tracker,
      Array.from({ length: frames }, () => [FIST]),
      15 * 33,
    );
    expect(held).toEqual([{ type: "back" }]);
    expect(tracker.state.hold).toBe(0);
  });

  it("cerrar la mano un momento o mover el puño no vuelve", () => {
    const quick = new GestureTracker();
    const blink = [
      ...Array.from({ length: 16 }, () => [FIST]),
      ...Array.from({ length: 30 }, () => [OPEN]),
    ];
    expect(run(quick, blink)).toEqual([]);

    const moving = new GestureTracker();
    const frames = Array.from({ length: 60 }, (_, i) => [
      hand({ x: 0.3 + 0.012 * i, fingers: ["down", "down", "down", "down"] }),
    ]);
    expect(run(moving, frames)).toEqual([]);
  });

  it("también desliza con el índice o con la mano relajada", () => {
    for (const fingers of [
      ["up", "down", "down", "down"],
      ["up", "up", "down", "down"],
    ] as const) {
      const tracker = new GestureTracker();
      const events = run(tracker, [
        ...slide([0.5, 0.35], [0.5, 0.35], 3, { fingers: [...fingers] }),
        ...slide([0.5, 0.35], [0.5, 0.5], 6, { fingers: [...fingers] }),
      ]);
      expect(events).toEqual([{ type: "move", direction: "down" }]);
    }
  });

  it("arriba y abajo piden menos recorrido que los costados", () => {
    const vertical = run(new GestureTracker(), [
      ...slide([0.5, 0.5], [0.5, 0.5], 3),
      ...slide([0.5, 0.5], [0.5, 0.42], 5),
    ]);
    expect(vertical).toEqual([{ type: "move", direction: "up" }]);
    const horizontal = run(new GestureTracker(), [
      ...slide([0.5, 0.5], [0.5, 0.5], 3),
      ...slide([0.5, 0.5], [0.42, 0.5], 5),
    ]);
    expect(horizontal).toEqual([]);
  });

  it("corrige la cámara vertical del celular", () => {
    // Imagen de 3:4 (más alta que ancha): 0,05 de la altura es más que 0,05 del ancho.
    expect(toCameraSpace({ x: 0.5, y: 0.6 }, 0.75)).toEqual({ x: 0.5, y: expect.closeTo(0.8) });
    expect(toCameraSpace({ x: 0.5, y: 0.6 }, 4 / 3)).toEqual({ x: expect.closeTo(2 / 3), y: 0.6 });
    const frames = [...slide([0.5, 0.5], [0.5, 0.5], 3), ...slide([0.5, 0.5], [0.5, 0.551], 5)];
    expect(run(new GestureTracker(), frames, 0, 1)).toEqual([]);
    expect(run(new GestureTracker(), frames, 0, 0.75)).toEqual([
      { type: "move", direction: "down" },
    ]);
  });

  it("usa los umbrales calibrados", () => {
    const tracker = new GestureTracker();
    const frames = [...slide([0.5, 0.5], [0.5, 0.5], 3), ...slide([0.5, 0.5], [0.44, 0.5], 5)];
    expect(run(tracker, frames)).toEqual([]);
    tracker.configure({ swipeX: 0.05 });
    expect(tracker.swipe.swipeX).toBe(0.05);
    expect(run(tracker, frames, 2000)).toEqual([{ type: "move", direction: "right" }]);
  });

  it("dos manos abiertas deslizándose cambian de sección", () => {
    const tracker = new GestureTracker();
    const frames = Array.from({ length: 10 }, (_, i) => {
      const k = Math.max(0, i - 3) / 6;
      const dx = -0.25 * k;
      return [hand({ x: 0.3 + dx }), hand({ x: 0.75 + dx })];
    });
    expect(run(tracker, frames)).toEqual([{ type: "section", direction: "next" }]);
    expect(tracker.state.hands).toBe(2);
  });

  it("sin manos se reinicia", () => {
    const tracker = new GestureTracker();
    run(tracker, [[OPEN], [OPEN], [OPEN]]);
    expect(tracker.state).toEqual({ hands: 1, pose: "open", hold: 0, tilt: 0 });
    tracker.update([], 200);
    expect(tracker.state).toEqual({ hands: 0, pose: "none", hold: 0, tilt: 0 });
  });
});

describe("calibración", () => {
  /** Alimenta la sesión cuadro por cuadro desde `t`. Devuelve el tiempo final. */
  function feed(session: CalibrationSession, frames: HandLandmarks[][], t: number): number {
    frames.forEach((hands, i) => session.update(hands, t + i * 33));
    return t + frames.length * 33;
  }
  const still = (n: number, spec: Partial<HandSpec> = {}) =>
    Array.from({ length: n }, () => [hand(spec)]);
  const pause = (n = 32) => Array.from({ length: n }, (): HandLandmarks[] => []);

  it("mide un deslizamiento hasta que la mano frena", () => {
    const meter = new SwipeMeter("right");
    let amplitude: number | null = null;
    const points = [
      ...Array.from({ length: 3 }, () => 0.7),
      ...Array.from({ length: 7 }, (_, i) => 0.7 - (0.2 * (i + 1)) / 7),
      ...Array.from({ length: 8 }, () => 0.5),
    ];
    points.forEach((x, i) => {
      amplitude = meter.update({ x, y: 0.5 }, i * 33) ?? amplitude;
    });
    expect(amplitude).toBeCloseTo(0.2, 5);
    // Un movimiento en diagonal no cuenta.
    const diagonal = new SwipeMeter("right");
    const results = Array.from({ length: 16 }, (_, i) => {
      const k = Math.min(1, i / 7);
      return diagonal.update({ x: 0.7 - 0.1 * k, y: 0.3 + 0.2 * k }, i * 33);
    });
    expect(results.every((value) => value === null)).toBe(true);
  });

  it("los umbrales salen del recorrido medido, dentro de límites", () => {
    expect(thresholdsFrom({ left: 0.2, right: 0.16, up: 0.1, down: 0.12 })).toEqual({
      swipeX: expect.closeTo(0.099, 3),
      swipeY: expect.closeTo(0.0605, 3),
      tilt: DEFAULT_TILT,
    });
    expect(thresholdsFrom({ left: 2, up: 0.001 })).toEqual({
      swipeX: THRESHOLD_LIMITS.swipeX[1],
      swipeY: THRESHOLD_LIMITS.swipeY[0],
      tilt: DEFAULT_TILT,
    });
    expect(thresholdsFrom({})).toEqual({ swipeX: 0.11, swipeY: 0.065, tilt: DEFAULT_TILT });
  });

  it("recorre los pasos midiendo a la persona", () => {
    const session = new CalibrationSession();
    expect(session.view().step).toBe("hand");
    let t = feed(session, still(30), 0);
    expect(session.view(t).celebrating).toBe("hand");
    expect(session.step).toBe("right");
    t = feed(session, pause(), t);

    t = feed(
      session,
      [
        ...slide([0.7, 0.5], [0.7, 0.5], 3),
        ...slide([0.7, 0.5], [0.52, 0.5], 6),
        ...still(8, { x: 0.52 }),
      ],
      t,
    );
    expect(session.step).toBe("left");
    expect(session.measured.right).toBeCloseTo(0.18, 5);

    session.skip();
    expect(session.step).toBe("tilt-down");
    const tilt = (pitch: number, n: number) => Array.from({ length: n }, () => [hand({ pitch })]);
    t = feed(session, [...tilt(0, 8), ...tilt(10, 1), ...tilt(20, 1), ...tilt(25, 14)], t);
    expect(session.step).toBe("tilt-up");
    expect(session.measuredTilt.down).toBeGreaterThan(20);
    session.skip();
    expect(session.step).toBe("pinch");
    t = feed(session, pause(), t);
    t = feed(session, still(14, { pinch: true }), t);
    expect(session.step).toBe("fist");
    t = feed(session, pause(), t);
    t = feed(session, still(10, { fingers: ["down", "down", "down", "down"] }), t);
    expect(session.view(t).progress).toBeGreaterThan(0.1);
    expect(session.step).toBe("fist");
    t = feed(session, still(30, { fingers: ["down", "down", "down", "down"] }), t);
    expect(session.step).toBe("sections");
    session.skip();
    expect(session.done).toBe(true);
    expect(session.result.swipeX).toBeCloseTo(0.18 * 0.55, 5);
    expect(session.result.swipeY).toBe(0.065);
    expect(session.result.tilt).toBeCloseTo((session.measuredTilt.down ?? 0) * 0.6, 5);
  });
});

describe("pickInDirection", () => {
  const box = (left: number, top: number, width = 100, height = 150): Box => ({
    left,
    top,
    width,
    height,
  });
  // Dos filas de pósters: la de arriba en y=0 y la de abajo en y=200.
  const row1 = [box(0, 0), box(120, 0), box(240, 0)];
  const row2 = [box(60, 200), box(180, 200), box(300, 200)];
  const all = [...row1, ...row2];

  it("a los costados se queda en la fila", () => {
    expect(pickInDirection(row1[1] as Box, all, "right")).toBe(2);
    expect(pickInDirection(row1[1] as Box, all, "left")).toBe(0);
    expect(pickInDirection(row1[2] as Box, all.slice(0, 2), "right")).toBe(-1);
  });

  it("arriba y abajo eligen el más alineado de la otra fila", () => {
    expect(pickInDirection(row1[1] as Box, all, "down")).toBe(3);
    expect(pickInDirection(row2[2] as Box, all, "up")).toBe(2);
    expect(pickInDirection(row1[0] as Box, row1, "up")).toBe(-1);
  });

  it("prefiere lo que comparte fila aunque haya algo más cerca en diagonal", () => {
    const from = box(0, 0);
    const far = box(400, 10);
    const diagonal = box(130, 180);
    expect(pickInDirection(from, [diagonal, far], "right")).toBe(1);
  });
});

describe("inclinar la mano", () => {
  /** Cuadros de una mano abierta y quieta con la inclinación de cada cuadro. */
  const tilting = (pitches: number[]) => pitches.map((pitch) => [hand({ pitch })]);
  const repeat = (pitch: number, n: number) => Array.from({ length: n }, () => pitch);
  const ramp = (from: number, to: number, n: number) =>
    Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);

  it("mide el cabeceo: 0 con los dedos arriba, positivo con las puntas hacia la cámara", () => {
    expect(handPitch(hand({ pitch: 0 }))).toBeCloseTo(0, 5);
    expect(handPitch(hand({ pitch: 20 }))).toBeCloseTo(20, 5);
    expect(handPitch(hand({ pitch: -25 }))).toBeCloseTo(-25, 5);
    // Sin profundidad no se puede medir.
    expect(handPitch(hand())).toBeNull();
  });

  it("baja al inclinar las puntas y sube al levantarlas, una vez por inclinación", () => {
    const detector = new TiltDetector();
    const pitches = [...repeat(0, 8), ...ramp(0, 25, 4), ...repeat(25, 3), ...ramp(25, 0, 4)];
    const steps = pitches.map((pitch, i) => detector.update(pitch, i * 33)).filter(Boolean);
    expect(steps).toEqual(["down"]);
    const up = [...ramp(0, -25, 4), ...repeat(-25, 3), ...ramp(-25, 0, 4), ...repeat(0, 4)];
    const more = up.map((pitch, i) => detector.update(pitch, 2000 + i * 33)).filter(Boolean);
    expect(more).toEqual(["up"]);
  });

  it("con la mano inclinada sigue bajando, más rápido cuanto más inclinada", () => {
    const steady = new TiltDetector();
    const frames = [...repeat(0, 8), ...repeat(25, 60)];
    const slow = frames.map((pitch, i) => steady.update(pitch, i * 33)).filter(Boolean).length;
    const strong = new TiltDetector();
    const fast = [...repeat(0, 8), ...repeat(40, 60)]
      .map((pitch, i) => strong.update(pitch, i * 33))
      .filter(Boolean).length;
    // ~2 s inclinada: el primer paso, la espera y varias repeticiones.
    expect(slow).toBeGreaterThanOrEqual(4);
    expect(fast).toBeGreaterThan(slow);
  });

  it("la posición del medio es la de cada persona", () => {
    const detector = new TiltDetector();
    // Alguien que sostiene la mano ya inclinada 30°: eso es su medio.
    const still = repeat(30, 30).map((pitch, i) => detector.update(pitch, i * 33));
    expect(still.filter(Boolean)).toEqual([]);
    expect(detector.baseline).toBeCloseTo(30, 0);
    const steps = [...ramp(30, 52, 4), ...repeat(52, 4)]
      .map((pitch, i) => detector.update(pitch, 1000 + i * 33))
      .filter(Boolean);
    expect(steps).toEqual(["down"]);
  });

  it("poco o un salto de un cuadro no cuenta", () => {
    const detector = new TiltDetector();
    const small = [...repeat(0, 8), ...repeat(DEFAULT_TILT - 6, 20)];
    expect(small.map((pitch, i) => detector.update(pitch, i * 33)).filter(Boolean)).toEqual([]);
    const blip = new TiltDetector();
    const spike = [...repeat(0, 8), 60, ...repeat(0, 10)];
    expect(spike.map((pitch, i) => blip.update(pitch, i * 33)).filter(Boolean)).toEqual([]);
  });

  it("el tracker baja el foco al inclinar la mano abierta", () => {
    const tracker = new GestureTracker();
    const events = run(tracker, tilting([...repeat(0, 8), ...ramp(0, 26, 4), ...repeat(26, 3)]));
    expect(events).toEqual([{ type: "move", direction: "down" }]);
    const up = new GestureTracker();
    expect(run(up, tilting([...repeat(0, 8), ...ramp(0, -26, 4), ...repeat(-26, 3)]))).toEqual([
      { type: "move", direction: "up" },
    ]);
  });

  it("usa los puntos 3D si llegan", () => {
    const tracker = new GestureTracker();
    const flat = hand();
    const frames = [...repeat(0, 8), ...ramp(0, 26, 4), ...repeat(26, 3)];
    const events = frames.flatMap((pitch, i) =>
      tracker.update([flat], i * 33, 1, [hand({ pitch })]),
    );
    expect(events).toEqual([{ type: "move", direction: "down" }]);
  });

  it("con el puño o la pinza no baja", () => {
    const tracker = new GestureTracker();
    const fist = (pitch: number) => [hand({ pitch, fingers: ["down", "down", "down", "down"] })];
    const frames = [...repeat(0, 8), ...repeat(30, 10)].map(fist);
    expect(run(tracker, frames)).toEqual([]);
  });

  it("un deslizamiento que además inclina la mano cuenta una sola vez", () => {
    const tracker = new GestureTracker();
    const frames = [
      ...Array.from({ length: 8 }, () => [hand({ y: 0.4, pitch: 0 })]),
      ...Array.from({ length: 6 }, (_, i) => [
        hand({ y: 0.4 + 0.02 * (i + 1), pitch: 5 * (i + 1) }),
      ]),
      ...Array.from({ length: 6 }, () => [hand({ y: 0.52, pitch: 30 })]),
    ];
    const events = run(tracker, frames);
    expect(events).toEqual([{ type: "move", direction: "down" }]);
  });

  it("en el modo puntero no mueve el foco: la inclinación desplaza la página", () => {
    const tracker = new GestureTracker({ mode: "pointer" });
    const tilt = run(tracker, tilting([...repeat(0, 8), ...repeat(36, 8)]));
    expect(tilt).toEqual([]);
    expect(tracker.state.tilt).toBeGreaterThan(0.4);
    const swipe = new GestureTracker({ mode: "pointer" });
    expect(
      run(swipe, [...slide([0.7, 0.5], [0.7, 0.5], 3), ...slide([0.7, 0.5], [0.45, 0.5])]),
    ).toEqual([]);
    // La pinza (clic) y dos manos (secciones) siguen.
    const pinch = run(
      swipe,
      Array.from({ length: 5 }, () => [hand({ pinch: true })]),
      1000,
    );
    expect(pinch).toEqual([{ type: "select" }]);
    swipe.setMode("focus");
    expect(swipe.gestureMode).toBe("focus");
  });

  it("mide la inclinación de prueba de la calibración", () => {
    const meter = new TiltMeter("down");
    let amplitude: number | null = null;
    [...repeat(0, 8), ...ramp(0, 24, 5), ...repeat(24, 12)].forEach((pitch, i) => {
      amplitude = meter.update(pitch, i * 33) ?? amplitude;
    });
    expect(amplitude).toBeGreaterThan(20);
    // Para el otro lado no cuenta.
    const wrong = new TiltMeter("up");
    const results = [...repeat(0, 8), ...repeat(24, 12)].map((pitch, i) =>
      wrong.update(pitch, i * 33),
    );
    expect(results.every((value) => value === null)).toBe(true);
  });

  it("la calibración ajusta la inclinación y las viejas quedan con la de fábrica", () => {
    expect(thresholdsFrom({}, { down: 30, up: 20 }).tilt).toBeCloseTo(15, 5);
    expect(thresholdsFrom({}, { down: 80 }).tilt).toBe(THRESHOLD_LIMITS.tilt[1]);
    window.localStorage.setItem(CALIBRATION_KEY, JSON.stringify({ swipeX: 0.1, swipeY: 0.06 }));
    expect(loadCalibration()).toEqual({ swipeX: 0.1, swipeY: 0.06, tilt: DEFAULT_TILT });
    window.localStorage.setItem(
      CALIBRATION_KEY,
      JSON.stringify({ swipeX: 0.1, swipeY: 0.06, tilt: 3 }),
    );
    expect(loadCalibration()?.tilt).toBe(THRESHOLD_LIMITS.tilt[0]);
    window.localStorage.removeItem(CALIBRATION_KEY);
  });
});

describe("modo puntero", () => {
  it("el puntero sale de entre el pulgar y el índice, espejado", () => {
    const anchor = pointerAnchor(hand({ pinch: true }));
    const open = hand();
    expect(anchor.x).toBeCloseTo((open[8] as Point).x, 1);
    // La derecha de la imagen es la izquierda de la pantalla (espejo).
    expect(toScreen({ x: 0.8, y: 0.16 })).toEqual({ x: 0, y: 0 });
    expect(toScreen({ x: 0.2, y: 0.7 })).toEqual({ x: 1, y: 1 });
    expect(toScreen({ x: 0.5, y: 0.43 })).toEqual({
      x: expect.closeTo(0.5),
      y: expect.closeTo(0.5),
    });
    expect(toScreen({ x: 0, y: 1 })).toEqual({ x: 1, y: 1 });
  });

  it("el filtro no tiembla quieto y sigue rápido al moverse", () => {
    const filter = new OneEuroFilter();
    const jitter = Array.from({ length: 30 }, (_, i) =>
      filter.filter(0.5 + (i % 2 ? 0.01 : -0.01), i * 33),
    );
    const spread = Math.max(...jitter.slice(10)) - Math.min(...jitter.slice(10));
    expect(spread).toBeLessThan(0.01);
    const moving = new OneEuroFilter();
    let last = 0;
    for (let i = 0; i <= 15; i++) last = moving.filter(i * 0.05, i * 33);
    expect(last).toBeGreaterThan(0.6);
  });

  it("sigue a la mano y se reinicia sin ella", () => {
    const pointer = new PointerTracker();
    expect(pointer.update(undefined, 0)).toBeNull();
    const first = pointer.update(hand({ x: 0.5, y: 0.5 }), 0);
    expect(first?.x).toBeGreaterThan(0.3);
    expect(first?.x).toBeLessThan(0.7);
  });
});
