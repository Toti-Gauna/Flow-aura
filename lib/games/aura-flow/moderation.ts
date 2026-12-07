import { normalizeGuess } from "./guess";

/**
 * Filtro de insultos para los intentos que se muestran en la TV (es, en, pt). Compara
 * palabra por palabra (así no marca palabras inocentes que contengan un insulto adentro) y
 * tolera letras estiradas ("mierdaaa" = "mierda") sin confundir "foro" con otra palabra.
 */

const BLOCKED = [
  // es
  "boludo",
  "boluda",
  "pelotudo",
  "pelotuda",
  "forro",
  "forra",
  "pija",
  "concha",
  "orto",
  "culiado",
  "culiao",
  "puto",
  "puta",
  "putazo",
  "mierda",
  "garca",
  "pendejo",
  "cabron",
  "verga",
  "chupala",
  "hdp",
  "ctm",
  "mogolico",
  "trolo",
  "maricon",
  // en
  "fuck",
  "fucking",
  "fucker",
  "motherfucker",
  "shit",
  "bitch",
  "cunt",
  "dick",
  "asshole",
  "bastard",
  "whore",
  "slut",
  // pt
  "porra",
  "caralho",
  "merda",
  "foda",
  "foder",
  "buceta",
  "viado",
  "cacete",
  "arrombado",
];

const BLOCKED_SET = new Set(BLOCKED);

/** La palabra tal cual y con las tiradas de 3 o más letras iguales reducidas a 2 y a 1. */
function variants(word: string): string[] {
  return [word, word.replace(/(.)\1{2,}/g, "$1$1"), word.replace(/(.)\1{2,}/g, "$1")];
}

export function isBlockedText(text: string): boolean {
  return normalizeGuess(text)
    .split(" ")
    .some((word) => variants(word).some((variant) => BLOCKED_SET.has(variant)));
}
