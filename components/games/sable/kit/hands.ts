import type { MotionControls } from "@/lib/games/motion/input";

/**
 * Las manos del kit pasadas al espacio de los juegos 2D: `y` de 0 a 1 (alto de la pantalla)
 * y `x` de 0 a `aspect` (misma unidad), con la posición anterior para probar el trazo entre
 * dos cuadros. Sin manos ni puntero, las flechas mueven una mano virtual (y Espacio la
 * cierra): así todo se puede jugar con el teclado.
 */
export interface HandPoint {
  x: number;
  y: number;
  /** Posición del cuadro anterior. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Altos de pantalla por segundo. */
  speed: number;
  /** Tamaño de la mano en la imagen (crece al acercarla a la cámara). */
  size: number;
  /** Cuánto creció en este cuadro, por segundo (empuje hacia la cámara). */
  thrust: number;
  fist: boolean;
  visible: boolean;
  /** No es una mano de la cámara (puntero o teclado). */
  virtual: boolean;
}

function point(): HandPoint {
  return {
    x: 0,
    y: 0.5,
    px: 0,
    py: 0.5,
    vx: 0,
    vy: 0,
    speed: 0,
    size: 0.1,
    thrust: 0,
    fist: false,
    visible: false,
    virtual: false,
  };
}

export function createHandPoints(): [HandPoint, HandPoint] {
  return [point(), point()];
}

const KEY_RANGE_X = 0.42;
const KEY_RANGE_Y = 0.36;

/** Lee las manos de este cuadro en `out`. Devuelve cuántas hay. */
export function readHands(
  controls: MotionControls,
  aspect: number,
  dt: number,
  out: [HandPoint, HandPoint],
  keyboardHand = true,
): number {
  let count = 0;
  for (let i = 0; i < 2; i++) {
    const hand = controls.hands[i]!;
    const p = out[i]!;
    let visible = hand.visible;
    let x = hand.x * aspect;
    let y = hand.y;
    let vx = hand.vx * aspect;
    let vy = hand.vy;
    let fist = hand.fist;
    let size = hand.size;
    let virtual = controls.source !== "camera";
    if (
      !visible &&
      i === 0 &&
      keyboardHand &&
      controls.present === 0 &&
      controls.source === "keyboard"
    ) {
      visible = true;
      virtual = true;
      x = (0.5 + controls.steer * KEY_RANGE_X) * aspect;
      y = 0.5 - controls.pitch * KEY_RANGE_Y;
      fist = controls.boost;
      size = 0.1;
      vx = p.visible && dt > 0 ? (x - p.x) / dt : 0;
      vy = p.visible && dt > 0 ? (y - p.y) / dt : 0;
    }
    if (visible) {
      p.px = p.visible ? p.x : x;
      p.py = p.visible ? p.y : y;
      p.thrust = p.visible && dt > 0 && p.size > 0 ? (size - p.size) / p.size / dt : 0;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.speed = Math.hypot(vx, vy);
      p.size = size;
      p.fist = fist;
      p.virtual = virtual;
      count++;
    } else {
      p.speed = 0;
      p.vx = 0;
      p.vy = 0;
      p.thrust = 0;
      p.fist = false;
    }
    p.visible = visible;
  }
  return count;
}
