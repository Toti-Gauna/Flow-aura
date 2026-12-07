import type { GenreId } from "./genres";
import type { Random } from "./random";

/** Vocabulario para sinopsis, elencos y episodios del catálogo mock. Todo inventado. */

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

export function fullName(random: Random): string {
  return `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}`;
}

export function synopsisFor(genre: GenreId, random: Random): string {
  const template = random.pick(TEMPLATES[genre]);
  const a = random.pick(FIRST_NAMES);
  let b = random.pick(FIRST_NAMES);
  while (b === a) b = random.pick(FIRST_NAMES);
  return template
    .replaceAll("{a}", a)
    .replaceAll("{b}", b)
    .replaceAll("{place}", random.pick(PLACES));
}

export function episodeSynopsis(random: Random): string {
  const a = random.pick(FIRST_NAMES);
  let b = random.pick(FIRST_NAMES);
  while (b === a) b = random.pick(FIRST_NAMES);
  return random.pick(EPISODE_TEMPLATES).replaceAll("{a}", a).replaceAll("{b}", b);
}

export function taglineFor(random: Random): string | null {
  return random.chance(0.7) ? random.pick(TAGLINES) : null;
}

export function episodeName(index: number, random: Random): string {
  return index === 0 ? "Piloto" : random.pick(EPISODE_WORDS);
}
