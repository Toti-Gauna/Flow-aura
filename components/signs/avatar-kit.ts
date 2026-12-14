/**
 * Piezas 3D de los personajes que señan: geometrías, materiales y texturas procedurales.
 * Todo se arma acá con código (sin modelos ni imágenes externas) y se comparte: una sola
 * geometría por falange para las dos manos, un material por superficie. Solo lo importa la
 * escena 3D (`sign-avatar-3d.tsx`), que se carga diferida.
 */
import {
  BackSide,
  BufferAttribute,
  CanvasTexture,
  Color,
  DataTexture,
  LatheGeometry,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  type BufferGeometry,
  type Material,
  type Texture,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import { BODY, HAND } from "@/lib/signs/body";
import type { Character } from "@/lib/signs/characters";
import { FINGER_NAMES } from "@/lib/signs/types";

/** Grosor del contorno de manos y antebrazos (casco invertido). */
export const OUTLINE = 0.0085;

export const ARM = {
  upper: [0.064, 0.054] as const,
  fore: [0.05, 0.04] as const,
} as const;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface CapsuleSpec {
  readonly length: number;
  /** Radio en la base y en la punta. */
  readonly r0: number;
  readonly r1: number;
  /** Cuánto se afina el medio (0 = recto): deja ver las articulaciones como nudillos. */
  readonly waist?: number;
  readonly radial: number;
  readonly cap?: number;
}

/**
 * Cápsula afinada sobre el eje +y: de `y = 0` (centro de la base) a `y = length` (centro de
 * la punta), con media esfera en cada extremo. Se ubica con la base en la articulación.
 */
function taperedCapsule({
  length,
  r0,
  r1,
  waist = 0,
  radial,
  cap = 6,
}: CapsuleSpec): BufferGeometry {
  const points: Vector2[] = [];
  for (let step = 0; step <= cap; step += 1) {
    const angle = -Math.PI / 2 + (step / cap) * (Math.PI / 2);
    points.push(new Vector2(Math.max(1e-5, r0 * Math.cos(angle)), r0 * Math.sin(angle)));
  }
  const shaft = 6;
  for (let step = 1; step < shaft; step += 1) {
    const t = step / shaft;
    const radius = lerp(r0, r1, t) * (1 - waist * Math.sin(Math.PI * t));
    points.push(new Vector2(radius, t * length));
  }
  for (let step = 0; step <= cap; step += 1) {
    const angle = (step / cap) * (Math.PI / 2);
    points.push(new Vector2(Math.max(1e-5, r1 * Math.cos(angle)), length + r1 * Math.sin(angle)));
  }
  return new LatheGeometry(points, radial);
}

type Tone = (x: number, y: number, z: number, nz: number) => Color;

/** Pinta la geometría con colores por vértice (el material usa `vertexColors`). */
function paint(geometry: BufferGeometry, tone: Tone): BufferGeometry {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const color = tone(
      position.getX(index),
      position.getY(index),
      position.getZ(index),
      normal.getZ(index),
    );
    colors[index * 3] = color.r;
    colors[index * 3 + 1] = color.g;
    colors[index * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

/** Elipsoide (para uñas y almohadillas), con los atributos de las cápsulas. */
function ellipsoid(radius: readonly [number, number, number], center: readonly number[]) {
  const geometry = new SphereGeometry(1, 12, 8);
  geometry.scale(radius[0], radius[1], radius[2]);
  geometry.translate(center[0]!, center[1]!, center[2]!);
  return geometry;
}

/** Esfera con los vértices de la costura unidos (sin uv ni normales): base para deformar. */
function weldedSphere(segments: number): BufferGeometry {
  const sphere = new SphereGeometry(1, segments, Math.round(segments * 0.75));
  sphere.deleteAttribute("uv");
  sphere.deleteAttribute("normal");
  const geometry = mergeVertices(sphere);
  sphere.dispose();
  return geometry;
}

const superShape = (value: number, exponent: number) =>
  Math.sign(value) * Math.abs(value) ** exponent;

/**
 * Losa redondeada (superelipsoide): una caja de bordes blandos, con normales suaves. Los
 * exponentes chicos la hacen más cuadrada; 1 es un elipsoide.
 */
export function slabGeometry(
  half: readonly [number, number, number],
  exponent: readonly [number, number, number],
  segments = 32,
): BufferGeometry {
  const geometry = weldedSphere(segments);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(
      index,
      superShape(position.getX(index), exponent[0]) * half[0],
      superShape(position.getY(index), exponent[1]) * half[1],
      superShape(position.getZ(index), exponent[2]) * half[2],
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Palma: una caja muy redondeada (superelipsoide), más angosta en la muñeca que en los
 * nudillos, con la línea de nudillos en diagonal como la de una mano real. Centro en el
 * origen, dedos hacia +y, palma hacia +z, pulgar hacia +x (mano derecha; la izquierda es su
 * espejo). `grow` la engorda para el contorno.
 */
function palmGeometry(grow: number, detail: "low" | "high"): BufferGeometry {
  const geometry = weldedSphere(detail === "high" ? 28 : 16);
  const halfWidth = HAND.palmWidth / 2 - 0.006 + grow;
  const halfLength = HAND.palmLength / 2 + grow;
  const halfThickness = HAND.palmThickness / 2 + grow;
  const position = geometry.getAttribute("position");
  const shape = superShape;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const along = (y + 1) / 2;
    // Más angosta en la muñeca y un poco más gruesa del lado del pulgar.
    const width = halfWidth * lerp(0.8, 1, smoothstep(0, 0.75, along));
    const thick = halfThickness * lerp(1, 0.82, along) * (x > 0 ? lerp(1, 1.12, x) : 1);
    let py = shape(y, 0.5) * halfLength;
    const px = shape(x, 0.42) * width;
    // Nudillos en diagonal: el del índice más alto que el del meñique.
    if (py > 0) py += (px / halfWidth) * 0.009 * (py / halfLength);
    position.setXYZ(index, px, py, shape(z, 0.75) * thick);
  }
  geometry.computeVertexNormals();
  return geometry;
}

interface HandTones {
  readonly back: Color;
  readonly palm: Color;
  readonly nail: Color;
  readonly robot: boolean;
}

/** Del dorso (z < 0) a la palma (z > 0): la palma más clara, para leer hacia dónde mira. */
const sideTone = (tones: HandTones, nz: number) =>
  tones.back.clone().lerp(tones.palm, smoothstep(-0.2, 0.45, nz));

function paintPalm(geometry: BufferGeometry, tones: HandTones): BufferGeometry {
  return paint(geometry, (_x, _y, _z, nz) => sideTone(tones, nz));
}

/** Largo y radios de una falange (`finger`: 0 = pulgar). */
function phalanxSize(finger: number, joint: number) {
  const name = finger === 0 ? "thumb" : FINGER_NAMES[finger - 1]!;
  const base = finger === 0 ? HAND.thumbRadius : HAND.fingerRadius;
  const taper = HAND.fingerTaper[name];
  const length =
    finger === 0 ? HAND.thumbLength[joint]! : HAND.fingerLength[FINGER_NAMES[finger - 1]!][joint]!;
  return { length, r0: base * taper[joint]!, r1: base * taper[joint + 1]! };
}

/**
 * Una falange con su color: dorso, yema y, en la última, la uña (Mora) o la punta de goma
 * (Chapita). El eje +z local es el lado de la yema; la uña va en −z.
 */
function phalanxGeometry(
  finger: number,
  joint: number,
  tones: HandTones,
  detail: "low" | "high",
): BufferGeometry {
  const { length, r0, r1 } = phalanxSize(finger, joint);
  const radial = detail === "high" ? 14 : 9;
  const capsule = taperedCapsule({
    length,
    r0,
    r1,
    waist: finger === 0 && joint === 0 ? 0 : 0.08,
    radial,
    cap: detail === "high" ? 5 : 3,
  });
  const last = joint === 2;
  paint(capsule, (_x, y, _z, nz) => {
    const color = sideTone(tones, nz);
    if (!tones.robot) return color;
    // Chapita: anillos más oscuros en las articulaciones y la punta de goma de color.
    if (last && y > length * 0.5) return tones.nail.clone();
    return y < length * 0.1 || y > length * 0.9 ? color.multiplyScalar(0.78) : color;
  });
  if (!last || tones.robot) return capsule;
  const r = lerp(r0, r1, 0.62);
  const nail = paint(
    ellipsoid([r * 0.74, length * 0.36, r * 0.34], [0, length * 0.64, -r * 0.82]),
    () => tones.nail,
  );
  const merged = mergeGeometries([capsule, nail]);
  capsule.dispose();
  nail.dispose();
  return merged;
}

/** Falange del contorno: la misma cápsula, más gruesa y sin color. */
function phalanxOutline(finger: number, joint: number, detail: "low" | "high"): BufferGeometry {
  const { length, r0, r1 } = phalanxSize(finger, joint);
  return taperedCapsule({
    length,
    r0: r0 + OUTLINE,
    r1: r1 + OUTLINE,
    radial: detail === "high" ? 12 : 8,
    cap: 3,
  });
}

/* ── Texturas procedurales ───────────────────────────────────────────────────────── */

/** Mapa de normales a partir de un mapa de alturas (0–1) de `size × size`, repetible. */
function normalMap(height: Float32Array, size: number, strength: number): DataTexture {
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const offset = (y * size + x) * 4;
      data[offset] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[offset + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      data[offset + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      data[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Lana: hebras gruesas paralelas (a lo largo de `v`) con la torsión de los cabos en
 * diagonal. Sobre una esfera quedan como mechones de lana que bajan desde la coronilla.
 */
export function yarnNormalMap(): DataTexture {
  const size = 128;
  const strands = 6;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * strands;
      const local = u - Math.floor(u);
      const ridge = Math.sin(local * Math.PI);
      const twist = 0.5 + 0.5 * Math.sin(((y / size) * 7 + local * 1.4) * Math.PI * 2);
      height[y * size + x] = ridge * (0.72 + 0.28 * twist);
    }
  }
  return normalMap(height, size, 3.2);
}

/** Tela: trama de tejido plano (hilos que pasan por arriba y por abajo). */
export function weaveNormalMap(): DataTexture {
  const size = 64;
  const threads = 8;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * threads;
      const v = (y / size) * threads;
      const warp = Math.sin((u - Math.floor(u)) * Math.PI);
      const weft = Math.sin((v - Math.floor(v)) * Math.PI);
      const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
      height[y * size + x] = over ? 0.5 + 0.5 * warp * (0.6 + 0.4 * weft) : 0.5 * weft;
    }
  }
  return normalMap(height, size, 1.4);
}

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Parche cosido del vestido: tela de otro color con puntadas alrededor y en cruz. */
export function patchTexture(fill: string, stitch: string): Texture {
  return canvasTexture(128, (ctx) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = stitch;
    ctx.lineCap = "round";
    ctx.lineWidth = 7;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(16, 16, 96, 96);
    ctx.setLineDash([]);
    ctx.lineWidth = 6;
    for (const [x, y] of [
      [16, 16],
      [112, 16],
      [16, 112],
      [112, 112],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 7);
      ctx.lineTo(x + 7, y + 7);
      ctx.moveTo(x + 7, y - 7);
      ctx.lineTo(x - 7, y + 7);
      ctx.stroke();
    }
  });
}

/** Cara del dial de Chapita: marcas alrededor y un aro. */
export function dialTexture(fill: string, ink: string): Texture {
  return canvasTexture(128, (ctx) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = ink;
    ctx.lineCap = "round";
    for (let tick = 0; tick < 12; tick += 1) {
      const angle = (tick / 12) * Math.PI * 2;
      const major = tick % 3 === 0;
      ctx.lineWidth = major ? 7 : 4;
      const inner = major ? 36 : 42;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(angle) * inner, 64 + Math.sin(angle) * inner);
      ctx.lineTo(64 + Math.cos(angle) * 52, 64 + Math.sin(angle) * 52);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/**
 * Fondo: un degradé radial suave del color del personaje que se funde con el recuadro.
 * Detrás de la cabeza y el pecho queda un poco más claro, así la silueta se despega.
 */
export function backdropTexture(color: string): Texture {
  return canvasTexture(128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 52, 4, 64, 64, 64);
    const base = new Color(color);
    const css = (alpha: number, lift = 0) => {
      const tinted = base.clone().offsetHSL(0, 0, lift);
      return `rgb(${Math.round(tinted.r * 255)} ${Math.round(tinted.g * 255)} ${Math.round(tinted.b * 255)} / ${alpha})`;
    };
    gradient.addColorStop(0, css(0.95, 0.06));
    gradient.addColorStop(0.55, css(0.7));
    gradient.addColorStop(1, css(0));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/* ── Materiales ──────────────────────────────────────────────────────────────────── */

/**
 * Suma un contraluz de borde (Fresnel) de color: los contornos de la mano brillan un poco y
 * se despegan del fondo y de la ropa. No es una sombra ni un resplandor: es luz en el borde.
 */
function withRim(material: MeshStandardMaterial, color: string, strength: number) {
  const rim = new Color(color).multiplyScalar(strength);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = { value: rim };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 rimColor;\nvoid main() {")
      .replace(
        "#include <emissivemap_fragment>",
        [
          "#include <emissivemap_fragment>",
          "float rimFacing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);",
          "totalEmissiveRadiance += rimColor * pow(rimFacing, 2.6);",
        ].join("\n"),
      );
  };
  material.customProgramCacheKey = () => "sign-hand-rim";
  return material;
}

export interface Kit {
  readonly palm: BufferGeometry;
  readonly palmOutline: BufferGeometry;
  /** 15 falanges (5 dedos × 3) y su contorno, en el orden del esqueleto. */
  readonly phalanges: readonly BufferGeometry[];
  readonly phalangesOutline: readonly BufferGeometry[];
  readonly upperArm: BufferGeometry;
  readonly forearm: BufferGeometry;
  readonly forearmOutline: BufferGeometry;
  readonly ball: BufferGeometry;
  readonly hand: MeshStandardMaterial;
  readonly sleeve: Material;
  readonly forearmSkin: Material;
  readonly joint: Material;
  /** Puño de la manga (Mora) o aro de la muñeca (Chapita). */
  readonly cuff: Material;
  readonly outline: MeshBasicMaterial;
  readonly dispose: () => void;
}

/** Todo lo que comparten los dos brazos de un personaje. */
export function createKit(character: Character, detail: "low" | "high"): Kit {
  const { palette } = character;
  const robot = character.kind === "robot";
  const tones: HandTones = {
    back: new Color(palette.hand),
    palm: new Color(palette.palm),
    nail: new Color(palette.nail),
    robot,
  };
  const phalanges: BufferGeometry[] = [];
  const phalangesOutline: BufferGeometry[] = [];
  for (let finger = 0; finger < 5; finger += 1) {
    for (let joint = 0; joint < 3; joint += 1) {
      phalanges.push(phalanxGeometry(finger, joint, tones, detail));
      phalangesOutline.push(phalanxOutline(finger, joint, detail));
    }
  }
  const radial = detail === "high" ? 18 : 10;
  const hand = withRim(
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: robot ? 0.42 : 0.68,
      metalness: robot ? 0.22 : 0,
    }),
    palette.rim,
    robot ? 0.28 : 0.3,
  );
  const fabric = { roughness: 0.92, sheen: 0.6, sheenRoughness: 0.7 } as const;
  const metal = { roughness: 0.32, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.3 };
  const sleeve = new MeshPhysicalMaterial(
    robot
      ? { color: palette.arm, ...metal }
      : { color: palette.arm, ...fabric, sheenColor: new Color(palette.arm).offsetHSL(0, 0, 0.2) },
  );
  const forearmSkin = robot
    ? sleeve
    : withRim(new MeshStandardMaterial({ color: palette.hand, roughness: 0.7 }), palette.rim, 0.3);
  const joint = new MeshPhysicalMaterial(
    robot ? { color: palette.detail, ...metal } : { color: palette.hand, roughness: 0.7 },
  );
  const cuff = robot
    ? joint
    : new MeshPhysicalMaterial({
        color: palette.detail,
        ...fabric,
        sheenColor: new Color("#ffffff"),
      });
  const palm = paintPalm(palmGeometry(0, detail), tones);
  const parts = {
    palm,
    palmOutline: palmGeometry(OUTLINE, "low"),
    phalanges,
    phalangesOutline,
    upperArm: taperedCapsule({
      length: BODY.upperArm,
      r0: ARM.upper[0],
      r1: ARM.upper[1],
      waist: robot ? 0.08 : 0,
      radial,
    }),
    forearm: taperedCapsule({
      length: BODY.forearm,
      r0: ARM.fore[0],
      r1: ARM.fore[1],
      waist: robot ? 0.06 : -0.04,
      radial,
    }),
    forearmOutline: taperedCapsule({
      length: BODY.forearm,
      r0: ARM.fore[0] + OUTLINE,
      r1: ARM.fore[1] + OUTLINE,
      radial: 10,
      cap: 3,
    }),
    ball: new SphereGeometry(1, radial, Math.round(radial * 0.75)),
    hand,
    sleeve,
    forearmSkin,
    joint,
    cuff,
    outline: new MeshBasicMaterial({ color: palette.outline, side: BackSide }),
  };
  return {
    ...parts,
    dispose: () => {
      for (const geometry of [...phalanges, ...phalangesOutline]) geometry.dispose();
      for (const resource of [
        parts.palm,
        parts.palmOutline,
        parts.upperArm,
        parts.forearm,
        parts.forearmOutline,
        parts.ball,
        hand,
        sleeve,
        forearmSkin,
        joint,
        cuff,
        parts.outline,
      ]) {
        resource.dispose();
      }
    },
  };
}
