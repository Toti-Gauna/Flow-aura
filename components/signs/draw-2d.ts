/**
 * Dibujo 2D del personaje en un `<canvas>`: la versión para dispositivos `lite`, sin WebGL
 * o mientras carga la escena 3D. Usa el mismo esqueleto que la 3D; las manos se dibujan con
 * contorno y con la palma más clara que el dorso, para que cada dedo se lea aunque sea chico.
 */
import { AHEAD, type Gaze, type IdleMotion } from "@/lib/signs/animate";
import { BODY, HAND } from "@/lib/signs/body";
import type { Character } from "@/lib/signs/characters";
import type { Vec3 } from "@/lib/signs/math";
import type { FingerChain, FingerPads, HandRig, LimbRig, Skeleton } from "@/lib/signs/skeleton";
import { FINGER_NAMES, type FacePose } from "@/lib/signs/types";

/** Encuadre: centro vertical y alto visibles, en unidades del muñeco. */
export const VIEW = { centerY: 1.31, height: 2.06, depth: 0.22 } as const;

interface Projection {
  point(v: Vec3): readonly [number, number];
  /** Píxeles por unidad a la profundidad `z`. */
  scale(z: number): number;
}

function projection(width: number, height: number, bob: number): Projection {
  const unit = height / VIEW.height;
  const scale = (z: number) => unit * (1 + z * VIEW.depth);
  return {
    scale,
    point: ([x, y, z]) => {
      const k = scale(z);
      return [width / 2 + x * k, height / 2 - (y + bob - VIEW.centerY) * k];
    },
  };
}

type Ctx = CanvasRenderingContext2D;

function strokePath(ctx: Ctx, points: readonly (readonly [number, number])[], close = false) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (close) ctx.closePath();
}

/** Un tubo (brazo o dedo): contorno oscuro y relleno encima. */
function tube(
  ctx: Ctx,
  points: readonly (readonly [number, number])[],
  width: number,
  color: string,
  outline: string,
  edge: number,
) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  strokePath(ctx, points);
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + edge * 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rotation, 0, Math.PI * 2);
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/**
 * Un dedo: contorno de todo el dedo y encima cada falange afinada hacia la punta, del color
 * del lado que se ve (yema clara o dorso). La uña (o la punta de goma) marca la dirección.
 */
function drawFinger(
  ctx: Ctx,
  chain: FingerChain,
  pads: FingerPads,
  base: number,
  taper: readonly number[],
  k: number,
  view: Projection,
  character: Character,
  edge: number,
) {
  const { palette } = character;
  const points = chain.map(view.point);
  const width = (joint: number) => (taper[joint]! + taper[joint + 1]!) * base * k;
  ctx.lineCap = "round";
  ctx.strokeStyle = palette.outline;
  for (let joint = 0; joint < 3; joint += 1) {
    strokePath(ctx, [points[joint]!, points[joint + 1]!]);
    ctx.lineWidth = width(joint) + edge * 2;
    ctx.stroke();
  }
  for (let joint = 0; joint < 3; joint += 1) {
    strokePath(ctx, [points[joint]!, points[joint + 1]!]);
    ctx.lineWidth = width(joint);
    ctx.strokeStyle = pads[joint]![2] > 0.15 ? palette.palm : palette.hand;
    ctx.stroke();
  }
  // Uña o punta: en la última falange, del lado del dorso (solo si ese lado se ve).
  const [ax, ay] = points[2]!;
  const [bx, by] = points[3]!;
  const angle = Math.atan2(by - ay, bx - ax);
  const radius = width(2) / 2;
  const reach = Math.hypot(bx - ax, by - ay);
  if (character.kind === "robot") {
    ellipse(
      ctx,
      ax + (bx - ax) * 0.8,
      ay + (by - ay) * 0.8,
      reach * 0.45 + radius * 0.6,
      radius,
      angle,
    );
    ctx.fillStyle = palette.nail;
    ctx.fill();
    return;
  }
  const facing = -pads[2]![2];
  if (facing < 0.2) return;
  ellipse(
    ctx,
    ax + (bx - ax) * 0.68,
    ay + (by - ay) * 0.68,
    Math.max(radius * 0.5, reach * 0.32),
    radius * 0.62 * Math.min(1, facing * 1.4),
    angle,
  );
  ctx.fillStyle = palette.nail;
  ctx.fill();
}

function drawHand(ctx: Ctx, hand: HandRig, view: Projection, character: Character, edge: number) {
  const { palette } = character;
  const palmUp = hand.palmNormal[2] > 0;
  const k = view.scale(hand.palmCenter[2]);
  type Part = { z: number; draw: () => void };
  const parts: Part[] = [];
  // La palma se dibuja con un trazo grueso de puntas redondas sobre un contorno más chico:
  // queda como una manopla, sin esquinas duras.
  const [centerX, centerY] = view.point(hand.palmCenter);
  const round = HAND.palmWidth * 0.34 * k;
  const corners = hand.corners
    .map(view.point)
    .map(([x, y]) => [centerX + (x - centerX) * 0.66, centerY + (y - centerY) * 0.66] as const);
  parts.push({
    // La palma va apenas detrás de sus dedos cuando mira al frente, y delante si mira atrás.
    z: hand.palmCenter[2] - (palmUp ? 0.012 : -0.012),
    draw: () => {
      ctx.lineJoin = "round";
      strokePath(ctx, corners, true);
      ctx.lineWidth = round + edge * 2;
      ctx.strokeStyle = palette.outline;
      ctx.stroke();
      ctx.lineWidth = round;
      ctx.strokeStyle = palmUp ? palette.palm : palette.hand;
      ctx.fillStyle = palmUp ? palette.palm : palette.hand;
      ctx.stroke();
      ctx.fill();
    },
  });
  hand.fingers.forEach((chain, index) => {
    const name = index === 0 ? "thumb" : FINGER_NAMES[index - 1]!;
    const base = index === 0 ? HAND.thumbRadius : HAND.fingerRadius;
    const taper = HAND.fingerTaper[name];
    const pads = hand.pads[index]!;
    const z = (chain[1][2] + chain[2][2] + chain[3][2]) / 3;
    parts.push({
      z,
      draw: () => drawFinger(ctx, chain, pads, base, taper, k, view, character, edge),
    });
  });
  parts.sort((a, b) => a.z - b.z);
  for (const part of parts) part.draw();
}

function drawForearm(
  ctx: Ctx,
  limb: LimbRig,
  view: Projection,
  character: Character,
  edge: number,
) {
  const k = view.scale(limb.arm.wrist[2]);
  tube(
    ctx,
    [view.point(limb.arm.elbow), view.point(limb.arm.wrist)],
    0.105 * k,
    character.kind === "robot" ? character.palette.arm : character.palette.hand,
    character.palette.outline,
    edge,
  );
  if (character.kind === "robot") {
    const [x, y] = view.point(limb.arm.wrist);
    ellipse(ctx, x, y, 0.062 * k, 0.062 * k);
    ctx.fillStyle = character.palette.detail;
    ctx.fill();
  }
}

function drawUpperArm(
  ctx: Ctx,
  limb: LimbRig,
  view: Projection,
  character: Character,
  edge: number,
) {
  const k = view.scale(limb.arm.elbow[2]);
  tube(
    ctx,
    [view.point(limb.arm.shoulder), view.point(limb.arm.elbow)],
    0.125 * k,
    character.palette.arm,
    character.palette.outline,
    edge,
  );
}

function drawFace(
  ctx: Ctx,
  face: FacePose,
  blink: number,
  gaze: Gaze,
  unit: number,
  character: Character,
) {
  const { palette } = character;
  const eyeX = 0.13 * unit;
  const eyeY = -0.03 * unit;
  const lookX = Math.sin(gaze.yaw) * 0.04 * unit;
  const lookY = Math.sin(gaze.pitch) * 0.03 * unit;
  // Mejillas.
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.55;
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.2 * unit, 0.08 * unit, 0.055 * unit, 0.04 * unit);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ojos: se achican al parpadear y con la sonrisa grande.
  const open = (1 - blink) * (1 - Math.max(0, face.smile - 0.6) * 0.5);
  ctx.fillStyle = palette.ink;
  for (const side of [-1, 1]) {
    ellipse(
      ctx,
      side * eyeX + lookX,
      eyeY + lookY,
      0.042 * unit,
      Math.max(0.006, 0.055 * open) * unit,
    );
    ctx.fill();
    if (open > 0.5) {
      ctx.fillStyle = "#ffffff";
      ellipse(
        ctx,
        side * eyeX + lookX + 0.014 * unit,
        eyeY + lookY - 0.02 * unit,
        0.013 * unit,
        0.013 * unit,
      );
      ctx.fill();
      ctx.fillStyle = palette.ink;
    }
  }
  // Cejas: suben, bajan y se inclinan.
  ctx.strokeStyle = palette.ink;
  ctx.lineCap = "round";
  ctx.lineWidth = 0.026 * unit;
  for (const side of [-1, 1]) {
    const lift = face.brows * 0.045 * unit;
    const inner =
      -0.098 * unit - lift + Math.max(0, -face.brows) * 0.05 * unit - face.browTilt * 0.03 * unit;
    const outer =
      -0.088 * unit - lift - Math.max(0, -face.brows) * 0.015 * unit + face.browTilt * 0.04 * unit;
    ctx.beginPath();
    ctx.moveTo(side * (eyeX - 0.06 * unit), eyeY + inner);
    ctx.lineTo(side * (eyeX + 0.065 * unit), eyeY + outer);
    ctx.stroke();
  }
  // Boca: ancho, curva y apertura.
  const mouthY = 0.15 * unit;
  const half = (0.1 - face.round * 0.055) * unit;
  const curve = face.smile * 0.085 * unit;
  const gap = face.open * 0.085 * unit;
  ctx.beginPath();
  ctx.moveTo(-half, mouthY - curve * 0.5);
  ctx.quadraticCurveTo(0, mouthY + curve - gap * 0.25, half, mouthY - curve * 0.5);
  ctx.quadraticCurveTo(0, mouthY + curve + gap, -half, mouthY - curve * 0.5);
  ctx.closePath();
  ctx.fillStyle = palette.ink;
  ctx.lineWidth = 0.024 * unit;
  ctx.lineJoin = "round";
  ctx.stroke();
  if (gap > 0.5) ctx.fill();
}

function drawHead(
  ctx: Ctx,
  face: FacePose,
  idle: IdleMotion,
  gaze: Gaze,
  view: Projection,
  character: Character,
  edge: number,
) {
  const { palette } = character;
  const [cx, cy] = view.point(BODY.headCenter);
  const unit = view.scale(BODY.headCenter[2]);
  const radius = BODY.headRadius * unit;
  const [nx, ny] = view.point(BODY.neck);
  ctx.save();
  // La cabeza gira sobre el cuello: inclinar (tilt) rota; negar y asentir corren los rasgos.
  ctx.translate(nx, ny);
  ctx.rotate(-face.tilt * 0.3 + idle.sway);
  ctx.translate(cx - nx, cy - ny + face.nod * 0.035 * unit);
  ctx.lineWidth = edge * 2;
  ctx.strokeStyle = palette.outline;
  if (character.kind === "ragdoll") {
    // Rodetes de lana a los costados.
    ctx.fillStyle = palette.top;
    for (const side of [-1, 1]) {
      ellipse(ctx, side * radius * 0.98, -radius * 0.55, radius * 0.36, radius * 0.36);
      ctx.fill();
      ctx.stroke();
      ellipse(ctx, side * radius * 0.82, -radius * 0.34, radius * 0.1, radius * 0.07, side * 0.6);
      ctx.fillStyle = palette.bodyAccent;
      ctx.fill();
      ctx.fillStyle = palette.top;
    }
    ellipse(ctx, 0, 0, radius, radius * 0.96);
    ctx.fillStyle = palette.face;
    ctx.fill();
    ctx.stroke();
    // Flequillo: un casquete arriba de la cara.
    ctx.save();
    ellipse(ctx, 0, 0, radius, radius * 0.96);
    ctx.clip();
    ctx.fillStyle = palette.top;
    ellipse(ctx, -radius * 0.25, -radius * 0.98, radius * 0.95, radius * 0.56, -0.12);
    ctx.fill();
    ellipse(ctx, radius * 0.6, -radius * 0.95, radius * 0.6, radius * 0.46, 0.3);
    ctx.fill();
    ctx.restore();
    // Costura en la mejilla: es de trapo.
    ctx.lineWidth = edge;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.78, radius * 0.38);
    ctx.lineTo(-radius * 0.56, radius * 0.5);
    for (const t of [0.25, 0.75]) {
      const sx = -radius * (0.78 - 0.22 * t);
      const sy = radius * (0.38 + 0.12 * t);
      ctx.moveTo(sx - radius * 0.03, sy + radius * 0.05);
      ctx.lineTo(sx + radius * 0.03, sy - radius * 0.05);
    }
    ctx.stroke();
  } else {
    // Antena con bolita.
    ctx.lineWidth = radius * 0.07 + edge * 2;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.8);
    ctx.lineTo(0, -radius * 1.28);
    ctx.stroke();
    ellipse(ctx, 0, -radius * 1.34, radius * 0.13, radius * 0.13);
    ctx.fillStyle = palette.detail;
    ctx.lineWidth = edge * 2;
    ctx.fill();
    ctx.stroke();
    // Tuercas a los costados.
    ctx.fillStyle = palette.arm;
    for (const side of [-1, 1]) {
      roundRect(
        ctx,
        side * radius * 1.06 - radius * 0.12,
        -radius * 0.2,
        radius * 0.24,
        radius * 0.4,
        radius * 0.08,
      );
      ctx.fill();
      ctx.stroke();
    }
    roundRect(ctx, -radius * 1.08, -radius * 0.86, radius * 2.16, radius * 1.74, radius * 0.62);
    ctx.fillStyle = palette.top;
    ctx.fill();
    ctx.stroke();
    // Pantalla de la cara.
    roundRect(ctx, -radius * 0.86, -radius * 0.6, radius * 1.72, radius * 1.26, radius * 0.42);
    ctx.fillStyle = palette.face;
    ctx.fill();
    ctx.lineWidth = edge;
    ctx.stroke();
  }
  ctx.translate((face.shake * 0.06 + Math.sin(gaze.yaw) * 0.03) * unit, 0);
  drawFace(ctx, face, idle.blink, gaze, unit, character);
  ctx.restore();
}

function drawTorso(ctx: Ctx, view: Projection, character: Character, edge: number, bottom: number) {
  const { palette } = character;
  const unit = view.scale(0);
  const [cx] = view.point([0, 0, 0]);
  const [, shoulderY] = view.point([0, BODY.shoulder[1] + 0.07, 0]);
  const [, neckY] = view.point(BODY.neck);
  ctx.lineWidth = edge * 2;
  ctx.strokeStyle = palette.outline;
  ctx.lineJoin = "round";
  if (character.kind === "ragdoll") {
    // Vestido: hombros redondeados que se abren hacia abajo.
    const top = 0.3 * unit;
    const base = 0.46 * unit;
    ctx.beginPath();
    ctx.moveTo(cx - top, shoulderY + 0.06 * unit);
    ctx.quadraticCurveTo(cx - top, shoulderY, cx - top + 0.1 * unit, shoulderY);
    ctx.lineTo(cx + top - 0.1 * unit, shoulderY);
    ctx.quadraticCurveTo(cx + top, shoulderY, cx + top, shoulderY + 0.06 * unit);
    ctx.lineTo(cx + base, bottom + edge * 4);
    ctx.lineTo(cx - base, bottom + edge * 4);
    ctx.closePath();
    ctx.fillStyle = palette.body;
    ctx.fill();
    ctx.stroke();
    // Parche con costuras y dos botones.
    ctx.save();
    ctx.translate(cx + 0.14 * unit, shoulderY + 0.42 * unit);
    ctx.rotate(0.14);
    roundRect(ctx, -0.075 * unit, -0.075 * unit, 0.15 * unit, 0.15 * unit, 0.02 * unit);
    ctx.fillStyle = palette.bodyAccent;
    ctx.fill();
    ctx.lineWidth = edge;
    ctx.setLineDash([edge * 2.5, edge * 2.5]);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.detail;
    for (const offset of [0.2, 0.36]) {
      ellipse(ctx, cx - 0.06 * unit, shoulderY + offset * unit, 0.024 * unit, 0.024 * unit);
      ctx.fill();
    }
    // Pañuelo de exploradora.
    ctx.lineWidth = edge * 2;
    ctx.beginPath();
    ctx.moveTo(cx - 0.2 * unit, neckY - 0.03 * unit);
    ctx.quadraticCurveTo(cx, neckY + 0.07 * unit, cx + 0.2 * unit, neckY - 0.03 * unit);
    ctx.lineTo(cx + 0.03 * unit, neckY + 0.2 * unit);
    ctx.closePath();
    ctx.fillStyle = palette.detail;
    ctx.fill();
    ctx.stroke();
  } else {
    // Cuello de resorte y cuerpo de barril.
    roundRect(ctx, cx - 0.08 * unit, neckY - 0.08 * unit, 0.16 * unit, 0.2 * unit, 0.03 * unit);
    ctx.fillStyle = palette.arm;
    ctx.fill();
    ctx.stroke();
    roundRect(
      ctx,
      cx - 0.36 * unit,
      shoulderY - 0.02 * unit,
      0.72 * unit,
      bottom - shoulderY + 0.4 * unit,
      0.2 * unit,
    );
    ctx.fillStyle = palette.body;
    ctx.fill();
    ctx.stroke();
    // Dial del pecho con su aguja y remaches.
    const dialY = shoulderY + 0.34 * unit;
    ellipse(ctx, cx, dialY, 0.12 * unit, 0.12 * unit);
    ctx.fillStyle = palette.bodyAccent;
    ctx.fill();
    ctx.lineWidth = edge;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, dialY);
    ctx.lineTo(cx + 0.06 * unit, dialY - 0.07 * unit);
    ctx.lineWidth = edge * 2;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.fillStyle = palette.face;
    for (const side of [-1, 1]) {
      ellipse(ctx, cx + side * 0.27 * unit, shoulderY + 0.1 * unit, 0.02 * unit, 0.02 * unit);
      ctx.fill();
    }
  }
}

/** Fondo: el mismo degradé suave de la escena 3D, para que el cambio de una a otra no salte. */
function drawBackdrop(ctx: Ctx, width: number, height: number, character: Character) {
  const color = character.palette.backdrop;
  const halo = ctx.createRadialGradient(
    width / 2,
    height * 0.36,
    height * 0.02,
    width / 2,
    height * 0.42,
    height * 0.62,
  );
  halo.addColorStop(0, `${color}f2`);
  halo.addColorStop(0.55, `${color}b3`);
  halo.addColorStop(1, `${color}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);
}

export interface DrawInput {
  readonly character: Character;
  readonly skeleton: Skeleton;
  readonly face: FacePose;
  readonly idle: IdleMotion;
  /** Hacia dónde mira (la mano que deletrea). */
  readonly gaze?: Gaze;
}

/** Dibuja un cuadro completo. `width` y `height` son los píxeles reales del lienzo. */
export function drawAvatar(ctx: Ctx, width: number, height: number, input: DrawInput): void {
  const { character, skeleton, face, idle, gaze = AHEAD } = input;
  const view = projection(width, height, idle.bob);
  const edge = Math.max(1, height / 190);
  ctx.clearRect(0, 0, width, height);
  drawBackdrop(ctx, width, height, character);
  drawUpperArm(ctx, skeleton.right, view, character, edge);
  drawUpperArm(ctx, skeleton.left, view, character, edge);
  drawTorso(ctx, view, character, edge, height);
  drawHead(ctx, face, idle, gaze, view, character, edge);
  // La mano más lejana primero; cada una con su antebrazo.
  const limbs = [skeleton.right, skeleton.left].sort(
    (a, b) => a.hand.palmCenter[2] - b.hand.palmCenter[2],
  );
  for (const limb of limbs) {
    drawForearm(ctx, limb, view, character, edge);
    drawHand(ctx, limb.hand, view, character, edge);
  }
}
