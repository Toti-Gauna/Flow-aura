import { describe, expect, it } from "vitest";

import {
  bodyLean,
  commitBest,
  deadZone,
  fallbackKey,
  FallbackInput,
  HOLD_MS,
  mirroredPalm,
  mixControls,
  createControls,
  MotionInput,
  readBest,
  steerFromHands,
  type HandsInput,
} from "@/lib/games/motion/input";
import type { HandLandmarks } from "@/lib/gestures";

import { hand } from "../../gestures/synthetic-hand";

const FIST = [false, false, false, false, false] as const;

/** Dos manos como un volante girado `angle` grados (positivo: a la derecha de la persona). */
function wheel(angle: number, { y = 0.5, size = 0.1, spread = 0.2, fist = false } = {}) {
  const radians = (angle * Math.PI) / 180;
  // En pantalla (espejada) la mano derecha baja al girar a la derecha. La imagen de la
  // cámara no está espejada: la mano de la derecha de la pantalla está en x = 1 − x.
  const aspect = 4 / 3;
  const dx = (Math.cos(radians) * spread) / aspect;
  const dy = Math.sin(radians) * spread;
  const shape = fist ? { up: FIST } : {};
  const right = hand({ x: 1 - (0.5 + dx), y: y + dy, size, ...shape });
  const left = hand({ x: 1 - (0.5 - dx), y: y - dy, size, ...shape });
  return [right, left] as HandLandmarks[];
}

function feed(input: MotionInput, frames: number, at: (i: number) => HandLandmarks[], t0 = 0) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    t = t0 + i * 33;
    const frame: HandsInput = { hands: at(i), t, aspect: 4 / 3 };
    input.update(frame);
    input.tick(t);
  }
  return t;
}

describe("steerFromHands", () => {
  it("espeja la palma: la x de la cámara se da vuelta", () => {
    const palm = mirroredPalm(hand({ x: 0.2, y: 0.4 }));
    expect(palm.x).toBeGreaterThan(0.7);
  });

  it("volante derecho → sin giro; girado a la derecha → positivo", () => {
    expect(steerFromHands(wheel(0)).roll).toBeCloseTo(0, 2);
    const right = steerFromHands(wheel(20));
    expect(right.roll).toBeCloseTo(0.5, 1);
    expect(right.present).toBe(2);
    expect(steerFromHands(wheel(-20)).roll).toBeCloseTo(-0.5, 1);
    expect(steerFromHands(wheel(80)).roll).toBe(1);
  });

  it("manos arriba del medio → cabeceo positivo", () => {
    const neutralY = mirroredPalm(wheel(0)[0]!).y;
    expect(steerFromHands(wheel(0, { y: 0.4 }), { neutralY }).pitch).toBeGreaterThan(0.5);
    expect(steerFromHands(wheel(0, { y: 0.6 }), { neutralY }).pitch).toBeLessThan(-0.5);
  });

  it("acercar las manos a la cámara empuja", () => {
    const options = { neutralSize: 0.1 };
    expect(steerFromHands(wheel(0, { size: 0.1 }), options).throttle).toBe(0);
    expect(steerFromHands(wheel(0, { size: 0.15 }), options).throttle).toBe(1);
  });

  it("una mano: su posición horizontal es el volante", () => {
    // x de cámara 0.3 = derecha de la pantalla.
    const one = steerFromHands([hand({ x: 0.3 })]);
    expect(one.present).toBe(1);
    expect(one.roll).toBeGreaterThan(0.5);
    expect(steerFromHands([hand({ x: 0.7 })]).roll).toBeLessThan(-0.5);
    expect(steerFromHands([]).present).toBe(0);
  });
});

describe("bodyLean", () => {
  const face = (x: number, roll = 0) => ({
    landmarks: Array.from({ length: 20 }, (_, i) => ({ x: x + (i % 5) * 0.004, y: 0.4 })),
    roll,
  });

  it("sin cara, 0; correrse a la derecha (x de cámara menor), positivo", () => {
    expect(bodyLean(null)).toBe(0);
    expect(bodyLean({ landmarks: [], roll: 10 })).toBe(0);
    expect(bodyLean(face(0.5))).toBeCloseTo(0, 1);
    expect(bodyLean(face(0.35))).toBeGreaterThan(0.6);
    expect(bodyLean(face(0.65))).toBeLessThan(-0.6);
    expect(bodyLean(face(0.1))).toBe(1);
  });
});

describe("MotionInput", () => {
  it("aprende el medio en el primer segundo y después mide el cabeceo", () => {
    const input = new MotionInput();
    const t = feed(input, 40, () => wheel(0, { y: 0.55 }));
    expect(input.calibrated).toBe(true);
    expect(input.controls.pitch).toBe(0);
    expect(input.controls.steer).toBe(0);
    feed(input, 30, () => wheel(0, { y: 0.4 }), t + 33);
    expect(input.controls.pitch).toBeGreaterThan(0.6);
    expect(input.controls.present).toBe(2);
    expect(input.controls.source).toBe("camera");
  });

  it("el volante girado da giro suavizado y con zona muerta", () => {
    const input = new MotionInput();
    const t = feed(input, 40, () => wheel(0));
    feed(input, 30, () => wheel(2), t + 33);
    expect(input.controls.steer).toBe(0);
    feed(input, 40, () => wheel(30), t + 2000);
    expect(input.controls.steer).toBeGreaterThan(0.6);
    expect(input.controls.steer).toBeLessThanOrEqual(1);
    // Las manos quedan ordenadas: [izquierda, derecha] en pantalla.
    expect(input.controls.hands[0].x).toBeLessThan(input.controls.hands[1].x);
  });

  it("sostiene los valores si la mano se pierde un momento y después vuelve al centro", () => {
    const input = new MotionInput();
    let t = feed(input, 40, () => wheel(0));
    t = feed(input, 40, () => wheel(30), t + 33);
    const held = input.controls.steer;
    // Unos cuadros sin manos: se sostiene.
    for (let i = 1; i <= 5; i++) {
      input.update({ hands: [], t: t + i * 33, aspect: 4 / 3 });
      input.tick(t + i * 33);
    }
    expect(input.controls.steer).toBeCloseTo(held, 5);
    expect(input.controls.present).toBe(2);
    // Pasado el tiempo de espera, vuelve al centro y no quedan manos.
    for (let i = 6; i < 80; i++) input.tick(t + i * 33);
    expect(t + 80 * 33 - t).toBeGreaterThan(HOLD_MS);
    expect(Math.abs(input.controls.steer)).toBeLessThan(0.02);
    expect(input.controls.present).toBe(0);
    expect(input.controls.source).toBe("none");
  });

  it("puños con histéresis, y velocidad de la palma para los golpes", () => {
    const input = new MotionInput();
    const t = feed(input, 20, () => wheel(0, { fist: true }));
    expect(input.controls.fists).toBe(true);
    expect(input.controls.hands[0].fist).toBe(true);
    feed(input, 20, () => wheel(0), t + 33);
    expect(input.controls.fists).toBe(false);
    expect(input.controls.hands[0].open).toBe(true);
    // Una mano que cruza la pantalla hacia la derecha (x de cámara baja).
    const one = new MotionInput();
    feed(one, 12, (i) => [hand({ x: 0.8 - i * 0.04 })]);
    const moving = one.controls.hands.find((h) => h.visible)!;
    expect(moving.vx).toBeGreaterThan(0.5);
    expect(moving.speed).toBeGreaterThan(0.5);
  });

  it("empujar las manos hacia la cámara prende el impulso, con histéresis", () => {
    const input = new MotionInput();
    let t = feed(input, 40, () => wheel(0, { size: 0.1 }));
    expect(input.controls.boost).toBe(false);
    t = feed(input, 10, () => wheel(0, { size: 0.14 }), t + 33);
    expect(input.controls.boost).toBe(true);
    // Vuelve un poco: sigue prendido (histéresis); del todo: se apaga.
    t = feed(input, 6, () => wheel(0, { size: 0.127 }), t + 33);
    expect(input.controls.boost).toBe(true);
    feed(input, 6, () => wheel(0, { size: 0.1 }), t + 33);
    expect(input.controls.boost).toBe(false);
  });

  it("con cara, `lean` sale de la cabeza; sin cara, del volante", () => {
    const input = new MotionInput();
    const landmarks = Array.from({ length: 10 }, () => ({ x: 0.3, y: 0.4 }));
    for (let i = 0; i < 30; i++) {
      input.update({ hands: [], t: i * 33 }, { landmarks, roll: 0 });
    }
    expect(input.controls.lean).toBeGreaterThan(0.7);
    expect(input.controls.source).toBe("camera");
    const other = new MotionInput();
    const t = feed(other, 40, () => wheel(0));
    feed(other, 40, () => wheel(-30), t + 33);
    expect(other.controls.lean).toBe(other.controls.steer);
    expect(other.controls.lean).toBeLessThan(-0.5);
  });

  it("no crea objetos nuevos por cuadro", () => {
    const input = new MotionInput();
    const controls = input.controls;
    const hands = controls.hands;
    feed(input, 10, () => wheel(10));
    expect(input.controls).toBe(controls);
    expect(input.controls.hands).toBe(hands);
  });
});

describe("FallbackInput", () => {
  it("las teclas suben con rampa y vuelven al centro", () => {
    const keys = new FallbackInput();
    keys.key("right", true);
    keys.step(0.05);
    expect(keys.controls.steer).toBeGreaterThan(0);
    expect(keys.controls.steer).toBeLessThan(1);
    for (let i = 0; i < 20; i++) keys.step(0.05);
    expect(keys.controls.steer).toBe(1);
    expect(keys.controls.source).toBe("keyboard");
    keys.key("right", false);
    for (let i = 0; i < 20; i++) keys.step(0.05);
    expect(keys.controls.steer).toBe(0);
    keys.key("up", true);
    keys.key("boost", true);
    for (let i = 0; i < 20; i++) keys.step(0.05);
    expect(keys.controls.pitch).toBe(1);
    expect(keys.controls.boost).toBe(true);
    keys.releaseAll();
    keys.step(0.05);
    expect(keys.controls.boost).toBe(false);
  });

  it("el puntero es una mano con velocidad y, apretado, maneja", () => {
    const pointer = new FallbackInput();
    pointer.pointer(0.2, 0.5, false);
    pointer.step(0.016);
    pointer.pointer(0.4, 0.5, false);
    pointer.step(0.016);
    const handNow = pointer.controls.hands[0];
    expect(handNow.visible).toBe(true);
    expect(handNow.x).toBeCloseTo(0.4);
    expect(handNow.vx).toBeGreaterThan(1);
    expect(pointer.controls.steer).toBe(0);
    expect(pointer.controls.source).toBe("pointer");
    pointer.pointer(0.9, 0.2, true);
    for (let i = 0; i < 30; i++) pointer.step(0.016);
    expect(pointer.controls.steer).toBe(1);
    expect(pointer.controls.pitch).toBe(1);
    expect(pointer.controls.fists).toBe(true);
    pointer.pointer(null);
    pointer.step(0.016);
    expect(pointer.controls.hands[0].visible).toBe(false);
  });

  it("reconoce flechas, WASD y el impulso", () => {
    expect(fallbackKey("ArrowLeft")).toBe("left");
    expect(fallbackKey("d")).toBe("right");
    expect(fallbackKey("W")).toBe("up");
    expect(fallbackKey(" ")).toBe("boost");
    expect(fallbackKey("Shift")).toBe("boost");
    expect(fallbackKey("x")).toBeNull();
  });
});

describe("mixControls y récord", () => {
  it("suma la cámara y el teclado, y usa las manos de la cámara si las ve", () => {
    const camera = createControls();
    const keys = createControls();
    const out = createControls();
    camera.steer = 0.4;
    camera.source = "camera";
    camera.present = 2;
    camera.hands[0].visible = true;
    camera.hands[0].x = 0.1;
    keys.steer = 0.9;
    keys.source = "keyboard";
    mixControls(camera, keys, out);
    expect(out.steer).toBe(1);
    expect(out.hands[0].x).toBe(0.1);
    expect(out.source).toBe("camera");
    camera.source = "none";
    camera.present = 0;
    camera.steer = 0;
    mixControls(camera, keys, out);
    expect(out.steer).toBe(0.9);
    expect(out.source).toBe("keyboard");
  });

  it("zona muerta sin salto", () => {
    expect(deadZone(0.05)).toBe(0);
    expect(deadZone(1)).toBe(1);
    expect(deadZone(-1)).toBe(-1);
    expect(deadZone(0.08)).toBeGreaterThan(0);
    expect(deadZone(0.08)).toBeLessThan(0.02);
  });

  it("guarda el récord solo si mejora", () => {
    const data = new Map<string, string>();
    const store = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
    expect(readBest("vuelo", store)).toBe(0);
    expect(commitBest("vuelo", 1200.7, store)).toEqual({ best: 1200, record: true });
    expect(commitBest("vuelo", 900, store)).toEqual({ best: 1200, record: false });
    expect(readBest("vuelo", store)).toBe(1200);
    expect(readBest("autos", store)).toBe(0);
    expect(commitBest("vuelo", 50, null)).toEqual({ best: 50, record: true });
  });
});
