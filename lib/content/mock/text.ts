import type { Locale } from "@/lib/i18n/locales";

import type { GenreId } from "./genres";
import type { Random } from "./random";

/**
 * Vocabulario para sinopsis, elencos y episodios del catálogo mock. Todo inventado.
 * Las listas en inglés son paralelas a las de español (mismo largo y orden): el PRNG elige
 * la misma posición en los dos idiomas, así el catálogo es el mismo y solo cambia el texto.
 */

/** Elige de la lista en español y devuelve lo que está en la misma posición del idioma. */
function pickIn(
  random: Random,
  locale: Locale,
  es: readonly string[],
  en: readonly string[],
): string {
  const item = random.pick(es);
  return locale === "en" ? (en[es.indexOf(item)] ?? item) : item;
}

export const FIRST_NAMES = [
  "Lucía",
  "Mateo",
  "Valentina",
  "Tomás",
  "Camila",
  "Joaquín",
  "Martina",
  "Benjamín",
  "Julieta",
  "Santino",
  "Abril",
  "Lautaro",
  "Renata",
  "Bruno",
  "Catalina",
  "Facundo",
  "Milagros",
  "Ignacio",
  "Pilar",
  "Gael",
  "Delfina",
  "Ramiro",
  "Sol",
  "Agustín",
  "Inés",
  "Federico",
  "Malena",
  "Emilio",
  "Rocío",
  "Iván",
] as const;

export const LAST_NAMES = [
  "Ferreyra",
  "Quiroga",
  "Sosa",
  "Benítez",
  "Aguirre",
  "Cabral",
  "Medina",
  "Ibarra",
  "Vidal",
  "Luján",
  "Paz",
  "Ojeda",
  "Montes",
  "Arce",
  "Gauna",
  "Ledesma",
  "Navarro",
  "Peralta",
  "Toledo",
  "Villalba",
  "Correa",
  "Salinas",
  "Rivas",
  "Acosta",
] as const;

export const PLACES = [
  "Ushuaia",
  "un pueblo de la Puna",
  "Rosario",
  "la costa atlántica",
  "Buenos Aires",
  "Mendoza",
  "una base antártica",
  "el Delta del Paraná",
  "Bariloche",
  "Córdoba",
  "Mar del Plata",
  "Jujuy",
  "una isla sin nombre",
  "Puerto Madryn",
  "Salta",
] as const;

const PLACES_EN: readonly string[] = [
  "Ushuaia",
  "a village in the Puna",
  "Rosario",
  "the Atlantic coast",
  "Buenos Aires",
  "Mendoza",
  "an Antarctic base",
  "the Paraná Delta",
  "Bariloche",
  "Córdoba",
  "Mar del Plata",
  "Jujuy",
  "a nameless island",
  "Puerto Madryn",
  "Salta",
];

const TEMPLATES: Record<GenreId, readonly string[]> = {
  accion: [
    "{a} tiene una sola noche para cruzar {place} y evitar que un cargamento robado cambie de manos.",
    "Ex integrante de un equipo de rescate, {a} vuelve a la acción cuando {b} desaparece en {place}.",
  ],
  aventura: [
    "Un mapa incompleto lleva a {a} y {b} desde {place} hasta un lugar que nadie volvió a encontrar.",
    "{a} acepta guiar una expedición por {place} sin saber que el verdadero objetivo es otro.",
  ],
  animacion: [
    "En un mundo hecho de papel y luz, {a} descubre que puede dibujar puertas hacia otros lugares.",
    "{a} y su robot de bolsillo emprenden un viaje para devolverle los colores a {place}.",
  ],
  "ciencia-ficcion": [
    "En 2089, {a} recibe un mensaje enviado desde {place} cuarenta años antes de que fuera escrito.",
    "Una falla en la red de energía de {place} revela que {a} no es quien cree ser.",
  ],
  comedia: [
    "{a} miente en una entrevista de trabajo y ahora tiene que dirigir un hotel en {place}.",
    "Dos familias que no se soportan comparten por error la misma casa de veraneo en {place}.",
  ],
  crimen: [
    "Una serie de robos perfectos en {place} lleva a {a} hasta una vieja conocida de la fuerza.",
    "{a} asume como fiscal en {place} y hereda un caso que todos prefieren olvidar.",
  ],
  documental: [
    "Un recorrido íntimo por {place} a través de quienes la habitan y la sostienen.",
    "Cámaras ocultas, diez años de rodaje y una pregunta: qué queda de {place} cuando nadie mira.",
  ],
  drama: [
    "{a} vuelve a {place} después de veinte años para cerrar la casa familiar y reabre todo lo demás.",
    "Cuando {b} enferma, {a} tiene que hacerse cargo del taller que juró no heredar.",
  ],
  familia: [
    "{a} y su abuelo arman el carro más raro de la carrera anual de {place}.",
    "Una mascota inesperada pone patas arriba las vacaciones de la familia de {a} en {place}.",
  ],
  fantasia: [
    "En {place} los relojes se detienen cada luna llena, y solo {a} sabe por qué.",
    "{a} encuentra un libro que escribe por su cuenta lo que va a pasar mañana.",
  ],
  misterio: [
    "Un faro que se enciende solo, un diario sin firma y {a} con una sola idea: entender qué pasa en {place}.",
    "Cada carta que llega a {place} anticipa una desaparición. {a} recibe la próxima.",
  ],
  musica: [
    "{a} arma una banda con desconocidos para tocar una única noche en {place}.",
    "Entre ensayos, giras y peleas, {a} y {b} intentan grabar el disco que les cambió la vida.",
  ],
  romance: [
    "{a} y {b} se cruzan todos los días en el mismo tren y nunca se hablaron. Hasta hoy.",
    "Un verano en {place}, una promesa y diez años después, la misma esquina.",
  ],
  terror: [
    "La nueva casa de {a} en {place} tiene una habitación que no figura en ningún plano.",
    "Un grupo de amigos alquila una cabaña en {place}. El dueño les pidió una sola cosa.",
  ],
  thriller: [
    "{a} escucha por error una llamada que no debía oír. Desde entonces, alguien sigue cada uno de sus pasos.",
    "Doce horas, un ascensor detenido en {place} y {a} empieza a sospechar de todos.",
  ],
};

const TEMPLATES_EN: Record<GenreId, readonly string[]> = {
  accion: [
    "{a} has a single night to cross {place} and stop a stolen shipment from changing hands.",
    "A former rescue team member, {a} is pulled back into action when {b} vanishes in {place}.",
  ],
  aventura: [
    "An unfinished map leads {a} and {b} from {place} to a place no one has found since.",
    "{a} agrees to guide an expedition through {place} without knowing its real goal.",
  ],
  animacion: [
    "In a world made of paper and light, {a} discovers they can draw doors to other places.",
    "{a} and a pocket-sized robot set out to bring the colors back to {place}.",
  ],
  "ciencia-ficcion": [
    "In 2089, {a} receives a message sent from {place} forty years before it was written.",
    "A fault in the power grid of {place} reveals that {a} isn't who they think they are.",
  ],
  comedia: [
    "{a} lies in a job interview and now has to run a hotel in {place}.",
    "Two families who can't stand each other end up sharing the same summer house in {place}.",
  ],
  crimen: [
    "A string of perfect robberies in {place} leads {a} to an old acquaintance on the force.",
    "{a} takes over as prosecutor in {place} and inherits a case everyone would rather forget.",
  ],
  documental: [
    "An intimate journey through {place}, told by the people who live there and keep it going.",
    "Hidden cameras, ten years of filming and one question: what's left of {place} when no one is watching.",
  ],
  drama: [
    "{a} returns to {place} after twenty years to close up the family home and reopens everything else.",
    "When {b} falls ill, {a} has to take over the workshop they swore never to inherit.",
  ],
  familia: [
    "{a} and their grandfather build the strangest cart in the yearly race of {place}.",
    "An unexpected pet turns {a}'s family vacation in {place} upside down.",
  ],
  fantasia: [
    "In {place} the clocks stop every full moon, and only {a} knows why.",
    "{a} finds a book that writes, all by itself, what will happen tomorrow.",
  ],
  misterio: [
    "A lighthouse that turns itself on, an unsigned diary and {a} with one goal: understand what's happening in {place}.",
    "Every letter that reaches {place} foretells a disappearance. {a} gets the next one.",
  ],
  musica: [
    "{a} puts together a band of strangers to play a single night in {place}.",
    "Between rehearsals, tours and fights, {a} and {b} try to record the album that changed their lives.",
  ],
  romance: [
    "{a} and {b} cross paths on the same train every day and have never spoken. Until today.",
    "One summer in {place}, a promise and, ten years later, the same street corner.",
  ],
  terror: [
    "{a}'s new house in {place} has a room that appears on no blueprint.",
    "A group of friends rents a cabin in {place}. The owner asked them for just one thing.",
  ],
  thriller: [
    "{a} accidentally overhears a call they were never meant to hear. Since then, someone has followed their every step.",
    "Twelve hours, an elevator stuck in {place} and {a} starts to suspect everyone.",
  ],
};

const TAGLINES = [
  "Algunas historias brillan en la oscuridad.",
  "Nada vuelve a ser igual.",
  "La verdad siempre deja rastro.",
  "Hay viajes que no tienen vuelta.",
  "El sur también existe.",
  "Una noche puede cambiarlo todo.",
  "Lo imposible es solo el comienzo.",
  "Mirá de nuevo.",
] as const;

const TAGLINES_EN: readonly string[] = [
  "Some stories shine in the dark.",
  "Nothing will ever be the same.",
  "The truth always leaves a trace.",
  "Some journeys have no way back.",
  "The south exists too.",
  "One night can change everything.",
  "The impossible is only the beginning.",
  "Look again.",
];

const EPISODE_WORDS = [
  "El regreso",
  "Señales",
  "La otra orilla",
  "Punto ciego",
  "Marea",
  "Lo que quedó",
  "Interferencias",
  "Cenizas",
  "La promesa",
  "Fuera de foco",
  "Vigilia",
  "Cruce",
  "Puertas",
  "El pacto",
  "Resplandor",
  "Bajo cero",
  "Ecos",
  "La caída",
  "Agosto",
  "Ruta perdida",
  "Antes del alba",
  "Raíces",
  "Contraseña",
  "Final abierto",
] as const;

const EPISODE_WORDS_EN: readonly string[] = [
  "The Return",
  "Signals",
  "The Other Shore",
  "Blind Spot",
  "Tide",
  "What Remained",
  "Interference",
  "Ashes",
  "The Promise",
  "Out of Focus",
  "Vigil",
  "Crossing",
  "Doors",
  "The Pact",
  "Glow",
  "Below Zero",
  "Echoes",
  "The Fall",
  "August",
  "Lost Road",
  "Before Dawn",
  "Roots",
  "Password",
  "Open Ending",
];

const EPISODE_TEMPLATES = [
  "{a} encuentra una pista que cambia todo lo que creía saber.",
  "Una visita inesperada obliga a {a} a elegir de qué lado está.",
  "{a} y {b} rompen la única regla que se habían impuesto.",
  "Un secreto del pasado sale a la luz en el peor momento.",
  "La tormenta deja a todos aislados y la tensión explota.",
  "{a} intenta reparar un error antes de que {b} se entere.",
  "Una noche larga, una decisión difícil y nada vuelve a ser igual.",
  "{b} desaparece y {a} sigue el único rastro que dejó.",
  "Todo parece en calma hasta que suena el teléfono.",
  "El plan sale perfecto. Demasiado perfecto.",
] as const;

const EPISODE_TEMPLATES_EN: readonly string[] = [
  "{a} finds a clue that changes everything they thought they knew.",
  "An unexpected visit forces {a} to choose a side.",
  "{a} and {b} break the only rule they had set for themselves.",
  "A secret from the past comes out at the worst possible moment.",
  "The storm leaves everyone cut off and the tension boils over.",
  "{a} tries to fix a mistake before {b} finds out.",
  "A long night, a hard decision and nothing is the same again.",
  "{b} disappears and {a} follows the only trail they left.",
  "Everything seems calm until the phone rings.",
  "The plan goes perfectly. Too perfectly.",
];

export function fullName(random: Random): string {
  return `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}`;
}

export function synopsisFor(genre: GenreId, random: Random, locale: Locale): string {
  const template = pickIn(random, locale, TEMPLATES[genre], TEMPLATES_EN[genre]);
  const a = random.pick(FIRST_NAMES);
  let b = random.pick(FIRST_NAMES);
  while (b === a) b = random.pick(FIRST_NAMES);
  return template
    .replaceAll("{a}", a)
    .replaceAll("{b}", b)
    .replaceAll("{place}", pickIn(random, locale, PLACES, PLACES_EN));
}

export function episodeSynopsis(random: Random, locale: Locale): string {
  const a = random.pick(FIRST_NAMES);
  let b = random.pick(FIRST_NAMES);
  while (b === a) b = random.pick(FIRST_NAMES);
  return pickIn(random, locale, EPISODE_TEMPLATES, EPISODE_TEMPLATES_EN)
    .replaceAll("{a}", a)
    .replaceAll("{b}", b);
}

export function taglineFor(random: Random, locale: Locale): string | null {
  return random.chance(0.7) ? pickIn(random, locale, TAGLINES, TAGLINES_EN) : null;
}

export function episodeName(index: number, random: Random, locale: Locale): string {
  if (index === 0) return locale === "en" ? "Pilot" : "Piloto";
  return pickIn(random, locale, EPISODE_WORDS, EPISODE_WORDS_EN);
}
