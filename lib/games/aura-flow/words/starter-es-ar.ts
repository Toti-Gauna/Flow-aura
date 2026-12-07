import type { Word } from "./index";

/**
 * Pack inicial es-AR (original) para desarrollo y tests de la G1.
 * El pack completo (600+ palabras, sinónimos, en y pt-BR, Kids) llega en la fase G6.
 */
const raw: Array<
  [text: string, category: string, difficulty: 1 | 2 | 3, synonyms?: readonly string[]]
> = [
  ["gato", "animales", 1],
  ["perro", "animales", 1, ["can", "pichicho"]],
  ["pez", "animales", 1],
  ["casa", "lugares", 1, ["hogar"]],
  ["sol", "naturaleza", 1],
  ["luna", "naturaleza", 1],
  ["nube", "naturaleza", 1],
  ["árbol", "naturaleza", 1],
  ["flor", "naturaleza", 1],
  ["pelota", "deportes", 1, ["balón"]],
  ["auto", "transporte", 1, ["coche", "carro"]],
  ["barco", "transporte", 1, ["buque"]],
  ["manzana", "comida", 1],
  ["torta", "comida", 1, ["pastel", "tarta"]],
  ["zapato", "objetos", 1, ["zapatilla"]],
  ["mate", "cultura argentina", 2],
  ["colectivo", "transporte", 2, ["bondi", "ómnibus", "micro"]],
  ["asado", "cultura argentina", 2],
  ["alfajor", "comida", 2],
  ["empanada", "comida", 2],
  ["bicicleta", "transporte", 2, ["bici"]],
  ["paraguas", "objetos", 2],
  ["guitarra", "objetos", 2],
  ["faro", "lugares", 2],
  ["cactus", "naturaleza", 2],
  ["tobogán", "lugares", 2, ["resbalín"]],
  ["helicóptero", "transporte", 2],
  ["pingüino", "animales", 2],
  ["hamaca", "objetos", 2, ["columpio"]],
  ["volcán", "naturaleza", 2],
  ["dulce de leche", "cultura argentina", 3],
  ["obelisco", "cultura argentina", 3],
  ["bandoneón", "cultura argentina", 3],
  ["eclipse", "naturaleza", 3],
  ["arcoíris", "naturaleza", 3, ["arco iris"]],
  ["terremoto", "naturaleza", 3, ["sismo"]],
  ["malabarista", "profesiones", 3],
  ["astronauta", "profesiones", 3, ["cosmonauta"]],
  ["ñoquis", "comida", 3, ["gnocchi"]],
  ["tormenta eléctrica", "naturaleza", 3, ["rayo", "relámpago"]],
  ["glaciar", "naturaleza", 3],
  ["carpincho", "animales", 3, ["capibara"]],
  ["fileteado", "cultura argentina", 3],
  ["tango", "cultura argentina", 3],
  ["siesta", "acciones", 3, ["dormir la siesta"]],
];

export const STARTER_WORDS_ES_AR: readonly Word[] = raw.map(
  ([text, category, difficulty, synonyms], i) => ({
    id: `es-ar-starter-${String(i + 1).padStart(3, "0")}`,
    text,
    category,
    difficulty,
    ...(synonyms ? { synonyms } : {}),
  }),
);
