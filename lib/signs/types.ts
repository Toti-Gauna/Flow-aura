/**
 * Modelo de datos de las señas (docs/SIGNS.md).
 *
 * Hay dos niveles:
 * - **Datos legibles** (`SignDefinition`): lo que escribe o corrige una persona. Nombres en
 *   vez de números: forma de la mano (`"fist"`), lugar (`"chin"`), hacia dónde mira la palma
 *   (`"forward"`), y una lista de pasos.
 * - **Pose numérica** (`BodyPose`): lo que consumen la interpolación y los dibujos. Sale de
 *   resolver los datos legibles (`resolveStep` en `pose.ts`).
 */
import type { Quat, Vec3 } from "./math";

/* ── Forma de la mano ───────────────────────────────────────────────────────────── */

export type FingerName = "index" | "middle" | "ring" | "pinky";
export const FINGER_NAMES: readonly FingerName[] = ["index", "middle", "ring", "pinky"];

/** Un dedo: flexión de cada articulación (0 = estirada, 1 = cerrada) y apertura lateral. */
export interface FingerPose {
  /** Nudillo (MCP), articulación media (PIP) y articulación de la punta (DIP). */
  readonly curl: readonly [number, number, number];
  /**
   * Apertura lateral: 0 = junto. Positivo aleja el dedo del eje de la mano (índice y mayor
   * hacia el pulgar; anular y meñique hacia el otro lado); negativo lo cruza al revés.
   */
  readonly spread: number;
}

/** El pulgar: hacia dónde apunta y cuánto se dobla. */
export interface ThumbPose {
  /** 1 = estirado hacia el costado, 0 = pegado al índice, −1 = cruzado sobre la palma. */
  readonly out: number;
  /** 0 = en el plano de la palma, 1 = despegado hacia adelante de la palma. */
  readonly forward: number;
  /** Flexión de la base y de la punta (0–1). */
  readonly curl: readonly [number, number];
}

/** Las cinco articulaciones de una mano, ya en números. */
export interface HandshapePose {
  readonly thumb: ThumbPose;
  readonly index: FingerPose;
  readonly middle: FingerPose;
  readonly ring: FingerPose;
  readonly pinky: FingerPose;
}

/* ── Datos legibles ─────────────────────────────────────────────────────────────── */

/** Dirección en el espacio de quien seña. Se pueden combinar dos con guion: `"up-forward"`. */
export type BaseDirection =
  /** Hacia quien mira. */
  | "forward"
  /** Hacia el cuerpo de quien seña. */
  | "back"
  | "up"
  | "down"
  /** Hacia la línea media del cuerpo. */
  | "in"
  /** Hacia afuera, del lado de esa mano. */
  | "out";
export type Direction = BaseDirection | `${BaseDirection}-${BaseDirection}`;

/** Lugares con nombre alrededor del cuerpo (coordenadas en `body.ts`). */
export type LocationName =
  | "rest"
  | "neutral"
  | "center"
  | "spell"
  | "front"
  | "side"
  | "high"
  | "forehead"
  | "temple"
  | "eye"
  | "nose"
  | "mouth"
  | "chin"
  | "cheek"
  | "ear"
  | "neck"
  | "shoulder"
  | "chest"
  | "heart"
  | "belly";

/**
 * Dónde está y cómo está una mano en un paso. Todo es opcional: lo que no se indica se
 * hereda del paso anterior de la misma seña.
 */
export interface HandTarget {
  /** Nombre de una forma de `HANDSHAPES`. */
  readonly shape?: string;
  /** Lugar donde queda el centro de la palma. */
  readonly at?: LocationName;
  /** Corrimiento desde el lugar: `[hacia afuera, hacia arriba, hacia adelante]`. */
  readonly offset?: Vec3;
  /** Hacia dónde mira la palma. */
  readonly palm?: Direction;
  /** Hacia dónde apuntan los dedos (el eje de la mano). */
  readonly fingers?: Direction;
}

export type BrowsName = "neutral" | "raised" | "furrowed" | "sad";
export type MouthName = "neutral" | "smile" | "frown" | "open" | "round" | "tight";

/** Rasgos no manuales: en las lenguas de señas las cejas y la boca son gramática. */
export interface FaceTarget {
  readonly brows?: BrowsName;
  readonly mouth?: MouthName;
  /** Cabeza: asentir (`nod`), negar (`shake`) o inclinar (`tilt`), de −1 a 1. */
  readonly nod?: number;
  readonly shake?: number;
  readonly tilt?: number;
}

/** Un paso de una seña: adónde llegan las manos y la cara. */
export interface SignStep {
  /** Mano dominante (la derecha del personaje). */
  readonly hand?: HandTarget;
  /** La otra mano. `"mirror"`: espejo de la dominante (señas simétricas). */
  readonly other?: HandTarget | "mirror";
  readonly face?: FaceTarget;
  /** Cuánto dura llegar a este paso, relativo a un paso normal (1). */
  readonly travel?: number;
  /** Cuánto se sostiene al llegar, relativo a una pausa normal (1). */
  readonly hold?: number;
}

export type SignCategory =
  | "alfabeto"
  | "numeros"
  | "saludos"
  | "cortesia"
  | "respuestas"
  | "familia"
  | "personas"
  | "sentimientos"
  | "acciones"
  | "cosas"
  | "preguntas"
  | "descripciones";

/**
 * Una seña. Un registro por seña, con campos que se leen sin saber programar: quien revisa
 * compara `description` con lo que ve y corrige los pasos.
 */
export interface SignDefinition {
  readonly id: string;
  /** Glosa (convención: mayúsculas). */
  readonly gloss: string;
  readonly category: SignCategory;
  /** Palabras del español que llevan a esta seña (sin tildes ni mayúsculas). */
  readonly words: readonly string[];
  /** Qué hace el personaje, en palabras: la referencia para revisar. */
  readonly description: string;
  /** Traducción de la glosa al inglés (solo para la interfaz en inglés). */
  readonly english: string;
  readonly steps: readonly SignStep[];
  /** Repite los pasos esta cantidad de veces (por defecto 1). */
  readonly repeat?: number;
  /**
   * `false`: borrador, pendiente de revisión por personas sordas e intérpretes de LSA.
   * Solo pasa a `true` cuando alguien de la comunidad lo validó.
   */
  readonly reviewed: boolean;
  /** Dudas o variantes conocidas, para quien revise. */
  readonly note?: string;
}

/* ── Pose numérica ──────────────────────────────────────────────────────────────── */

export interface HandPose {
  /** Centro de la palma, en el espacio del cuerpo. */
  readonly position: Vec3;
  readonly rotation: Quat;
  readonly shape: HandshapePose;
}

export interface FacePose {
  /** −1 = ceño fruncido, 0 = neutras, 1 = levantadas. */
  readonly brows: number;
  /** Inclinación de las cejas: 1 = caídas hacia afuera (tristeza). */
  readonly browTilt: number;
  /** −1 = boca hacia abajo, 1 = sonrisa. */
  readonly smile: number;
  /** 0 = cerrada, 1 = bien abierta. */
  readonly open: number;
  /** 0 = ancha, 1 = redonda (labios en "o"). */
  readonly round: number;
  readonly nod: number;
  readonly shake: number;
  readonly tilt: number;
}

/** Todo lo que se ve del personaje en un instante. */
export interface BodyPose {
  /** Mano dominante (derecha del personaje, a la izquierda de quien mira). */
  readonly right: HandPose;
  readonly left: HandPose;
  readonly face: FacePose;
}

export type HandSide = "right" | "left";
