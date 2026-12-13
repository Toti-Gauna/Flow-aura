/**
 * Alfabeto manual (dactilológico) y números, con una mano.
 *
 * BORRADOR, PENDIENTE DE REVISIÓN POR PERSONAS SORDAS E INTÉRPRETES DE LSA.
 * Las configuraciones se escribieron a partir de descripciones generales del alfabeto manual
 * usado en la Argentina, sin validación de la comunidad. Ninguna entrada está confirmada:
 * todas llevan `reviewed: false` y la interfaz lo muestra. Para corregir una letra alcanza
 * con cambiar su forma (`shape`, del catálogo de `handshapes.ts`), la orientación o los
 * pasos, y pasar `reviewed` a `true` cuando alguien de la comunidad la validó
 * (docs/SIGNS.md).
 */
import type { HandTarget, SignDefinition, SignStep } from "./types";

/** Posición base del deletreo: al costado del hombro, palma hacia quien mira. */
const BASE: HandTarget = { at: "spell", palm: "forward", fingers: "up" };

interface LetterOptions {
  readonly hand?: HandTarget;
  /** Pasos propios (letras con movimiento). Si no hay, la letra es una sola postura. */
  readonly steps?: readonly SignStep[];
  readonly note?: string;
}

function entry(
  kind: "letra" | "numero",
  char: string,
  shape: string,
  description: string,
  options: LetterOptions = {},
): SignDefinition {
  const hand: HandTarget = { ...BASE, shape, ...options.hand };
  return {
    id: `${kind}-${char}`,
    gloss: char.toUpperCase(),
    category: kind === "letra" ? "alfabeto" : "numeros",
    words: [char],
    english: char.toUpperCase(),
    description,
    steps: options.steps
      ? options.steps.map((step, index) =>
          index === 0 ? { ...step, hand: { ...hand, ...step.hand } } : step,
        )
      : [{ hand }],
    reviewed: false,
    note: options.note,
  };
}

const letter = (char: string, shape: string, description: string, options?: LetterOptions) =>
  entry("letra", char, shape, description, options);
const digit = (char: string, shape: string, description: string, options?: LetterOptions) =>
  entry("numero", char, shape, description, options);

/** Las 27 letras del alfabeto español, de la A a la Z con la Ñ. */
export const ALPHABET: readonly SignDefinition[] = [
  letter("a", "fist-thumb-side", "Puño cerrado con el pulgar estirado al costado del índice."),
  letter("b", "flat-thumb-in", "Mano plana, dedos juntos hacia arriba, pulgar sobre la palma."),
  letter("c", "c", "Mano arqueada en forma de C, vista de costado.", { hand: { palm: "in" } }),
  letter("d", "index-circle", "Índice hacia arriba; los otros dedos tocan el pulgar en círculo.", {
    hand: { palm: "in-forward" },
  }),
  letter("e", "bent-all", "Dedos doblados en gancho sobre el pulgar, palma al frente."),
  letter("f", "pinch", "Índice y pulgar se tocan; mayor, anular y meñique estirados."),
  letter("g", "point-thumb", "Índice apuntando de costado con el pulgar estirado.", {
    hand: { palm: "back", fingers: "in" },
  }),
  letter("h", "two-together", "Índice y mayor juntos apuntando de costado.", {
    hand: { palm: "back", fingers: "in" },
  }),
  letter("i", "pinky", "Meñique hacia arriba, el resto cerrado."),
  letter("j", "pinky", "Meñique estirado que dibuja una J en el aire.", {
    steps: [
      { hand: { offset: [0, 0.07, 0] }, hold: 0.3 },
      { hand: { offset: [0, -0.06, 0] }, travel: 0.7, hold: 0 },
      { hand: { offset: [-0.09, -0.08, 0], palm: "in-forward" }, travel: 0.7 },
    ],
  }),
  letter("k", "k", "Índice arriba, mayor hacia adelante y pulgar entre los dos."),
  letter("l", "point-thumb", "Índice arriba y pulgar al costado, en L."),
  letter("m", "three-together", "Índice, mayor y anular juntos apuntando hacia abajo.", {
    hand: { palm: "back", fingers: "down" },
  }),
  letter("n", "two-together", "Índice y mayor juntos apuntando hacia abajo.", {
    hand: { palm: "back", fingers: "down" },
  }),
  letter("ñ", "two-together", "Como la N, con un vaivén corto hacia los costados.", {
    hand: { palm: "back", fingers: "down" },
    steps: [
      { hand: { offset: [-0.05, 0, 0] }, hold: 0.2 },
      { hand: { offset: [0.05, 0, 0] }, travel: 0.6, hold: 0 },
      { hand: { offset: [-0.05, 0, 0] }, travel: 0.6, hold: 0 },
      { hand: { offset: [0.03, 0, 0] }, travel: 0.6 },
    ],
  }),
  letter("o", "o", "Las puntas de los dedos tocan el pulgar formando una O.", {
    hand: { palm: "in" },
  }),
  letter("p", "k", "Como la K, con la mano volcada hacia adelante.", {
    hand: { palm: "down", fingers: "forward" },
    note: "Orientación sin confirmar.",
  }),
  letter("q", "point-thumb", "Índice y pulgar apuntando hacia abajo.", {
    hand: { palm: "back", fingers: "down" },
    note: "Configuración sin confirmar.",
  }),
  letter("r", "two-crossed", "Índice y mayor cruzados, hacia arriba."),
  letter("s", "fist", "Puño cerrado con el pulgar por delante de los dedos."),
  letter("t", "thumb-between", "Puño con el pulgar asomando entre el índice y el mayor.", {
    note: "Configuración sin confirmar.",
  }),
  letter("u", "two-together", "Índice y mayor juntos hacia arriba."),
  letter("v", "two-apart", "Índice y mayor separados en V."),
  letter("w", "three-apart", "Índice, mayor y anular estirados y separados."),
  letter("x", "hook", "Índice doblado en gancho, el resto cerrado.", {
    hand: { palm: "in-forward" },
  }),
  letter("y", "thumb-pinky", "Pulgar y meñique estirados, el resto cerrado."),
  letter("z", "point", "Índice estirado que dibuja una Z en el aire.", {
    steps: [
      { hand: { offset: [-0.08, 0.08, 0] }, hold: 0.2 },
      { hand: { offset: [0.08, 0.08, 0] }, travel: 0.6, hold: 0 },
      { hand: { offset: [-0.08, -0.07, 0] }, travel: 0.7, hold: 0 },
      { hand: { offset: [0.08, -0.07, 0] }, travel: 0.6 },
    ],
  }),
];

/** Los números del 0 al 9, con una mano. */
export const DIGITS: readonly SignDefinition[] = [
  digit("0", "o", "Mano en O.", { hand: { palm: "in" } }),
  digit("1", "point", "Índice hacia arriba."),
  digit("2", "two-apart", "Índice y mayor separados."),
  digit("3", "three-thumb", "Pulgar, índice y mayor estirados."),
  digit("4", "four", "Cuatro dedos separados, pulgar sobre la palma."),
  digit("5", "open", "Mano abierta, cinco dedos separados."),
  digit("6", "thumb-pinky-touch", "El pulgar toca el meñique; los otros tres estirados.", {
    note: "Del 6 al 9 hay variantes; esta no está confirmada para LSA.",
  }),
  digit("7", "thumb-ring", "El pulgar toca el anular; los otros tres estirados.", {
    note: "Del 6 al 9 hay variantes; esta no está confirmada para LSA.",
  }),
  digit("8", "thumb-middle", "El pulgar toca el mayor; los otros tres estirados.", {
    note: "Del 6 al 9 hay variantes; esta no está confirmada para LSA.",
  }),
  digit("9", "pinch", "El pulgar toca el índice; los otros tres estirados.", {
    note: "Del 6 al 9 hay variantes; esta no está confirmada para LSA.",
  }),
];

const BY_CHAR = new Map<string, SignDefinition>(
  [...ALPHABET, ...DIGITS].map((sign) => [sign.words[0]!, sign]),
);

/** La seña de una letra o un número; mayúsculas y acentos van a la letra base (la ñ es propia). */
export function letterSign(char: string): SignDefinition | undefined {
  const lower = char.toLowerCase();
  if (lower === "ñ") return BY_CHAR.get(lower);
  return BY_CHAR.get(lower.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
}
