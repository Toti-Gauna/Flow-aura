/**
 * Vocabulario inicial de señas para contenido infantil.
 *
 * ╔══════════════════════════════════════════════════════════════════════════════════╗
 * ║ BORRADOR, PENDIENTE DE REVISIÓN POR PERSONAS SORDAS E INTÉRPRETES DE LSA.          ║
 * ║ Ninguna de estas señas fue validada. Son aproximaciones escritas sin acceso a un   ║
 * ║ diccionario de LSA ni a hablantes nativos, y varias pueden ser incorrectas o       ║
 * ║ corresponder a otra lengua de señas. No presentarlas como LSA correcta.            ║
 * ╚══════════════════════════════════════════════════════════════════════════════════╝
 *
 * Cómo corregir una seña (docs/SIGNS.md):
 * 1. Buscá su registro por `id` y compará `description` con la seña real.
 * 2. Corregí `description` y los `steps`: forma (`shape`, de `handshapes.ts`), lugar (`at`),
 *    corrimiento (`offset`: afuera, arriba, adelante), palma (`palm`) y dedos (`fingers`).
 *    `hand` es la mano dominante y `other` la otra (`"mirror"` la espeja).
 * 3. Cuando una persona sorda o intérprete de LSA la validó, pasá `reviewed` a `true` y
 *    borrá `note`.
 */
import type { SignDefinition } from "./types";

const draft = (sign: Omit<SignDefinition, "reviewed">): SignDefinition => ({
  ...sign,
  reviewed: false,
});

export const LEXICON: readonly SignDefinition[] = [
  /* ── Saludos y cortesía ─────────────────────────────────────────────────────────── */
  draft({
    id: "hola",
    gloss: "HOLA",
    english: "hello",
    category: "saludos",
    words: ["hola", "buenas"],
    description: "Mano plana junto a la sien que se aleja hacia afuera, con una sonrisa.",
    steps: [
      {
        hand: { shape: "flat", at: "temple", palm: "forward", fingers: "up" },
        face: { mouth: "smile", brows: "raised" },
      },
      { hand: { offset: [0.16, 0.02, 0.08], fingers: "up-out" } },
    ],
  }),
  draft({
    id: "chau",
    gloss: "CHAU",
    english: "bye",
    category: "saludos",
    words: ["chau", "adios", "chao"],
    description: "Mano abierta en alto, palma al frente, que se balancea de lado a lado.",
    steps: [
      {
        hand: {
          shape: "open",
          at: "spell",
          offset: [0, 0.2, 0],
          palm: "forward",
          fingers: "up-in",
        },
        face: { mouth: "smile" },
        hold: 0,
      },
      { hand: { fingers: "up-out" }, travel: 0.7, hold: 0 },
    ],
    repeat: 2,
  }),
  draft({
    id: "gracias",
    gloss: "GRACIAS",
    english: "thank you",
    category: "cortesia",
    words: ["gracias"],
    description: "Mano plana que sale del mentón hacia adelante y abajo, palma hacia arriba.",
    steps: [
      {
        hand: { shape: "flat", at: "chin", offset: [0, 0, 0.04], palm: "back", fingers: "up" },
        face: { mouth: "smile" },
      },
      { hand: { at: "front", offset: [0, -0.08, 0], palm: "up", fingers: "forward" } },
    ],
  }),
  draft({
    id: "por-favor",
    gloss: "POR-FAVOR",
    english: "please",
    category: "cortesia",
    words: ["porfavor", "porfa"],
    description: "Las dos palmas juntas frente al pecho, con un movimiento corto hacia abajo.",
    steps: [
      {
        hand: { shape: "flat", at: "center", offset: [0.02, 0.1, 0], palm: "in", fingers: "up" },
        other: "mirror",
        face: { brows: "raised" },
      },
      { hand: { offset: [0.02, 0, 0.04], fingers: "up-forward" }, other: "mirror" },
    ],
    note: "La frase «por favor» se une en una sola seña.",
  }),
  draft({
    id: "perdon",
    gloss: "PERDÓN",
    english: "sorry",
    category: "cortesia",
    words: ["perdon", "disculpa", "disculpame", "perdoname"],
    description: "Puño sobre el pecho que hace un círculo, con cara de pena.",
    steps: [
      {
        hand: { shape: "fist", at: "chest", offset: [0, 0.07, 0.04], palm: "back", fingers: "in" },
        face: { brows: "sad", mouth: "tight" },
        hold: 0,
      },
      { hand: { offset: [0.07, 0, 0.04] }, travel: 0.5, hold: 0 },
      { hand: { offset: [0, -0.07, 0.04] }, travel: 0.5, hold: 0 },
      { hand: { offset: [-0.07, 0, 0.04] }, travel: 0.5, hold: 0 },
      { hand: { offset: [0, 0.07, 0.04] }, travel: 0.5 },
    ],
  }),

  /* ── Respuestas ─────────────────────────────────────────────────────────────────── */
  draft({
    id: "si",
    gloss: "SÍ",
    english: "yes",
    category: "respuestas",
    words: ["si", "claro", "dale"],
    description: "Puño que asiente desde la muñeca, acompañado por la cabeza.",
    steps: [
      { hand: { shape: "fist", at: "neutral", palm: "forward", fingers: "up" }, hold: 0 },
      {
        hand: { palm: "down", fingers: "forward" },
        face: { nod: 0.8, mouth: "smile" },
        travel: 0.6,
        hold: 0,
      },
      { hand: { palm: "forward", fingers: "up" }, face: { nod: 0 }, travel: 0.6, hold: 0 },
    ],
    repeat: 2,
  }),
  draft({
    id: "no",
    gloss: "NO",
    english: "no",
    category: "respuestas",
    words: ["no", "nunca", "tampoco"],
    description: "Índice hacia arriba que se mueve de lado a lado; la cabeza niega.",
    steps: [
      {
        hand: {
          shape: "point",
          at: "neutral",
          offset: [0, 0.1, 0],
          palm: "forward",
          fingers: "up-in",
        },
        face: { shake: -0.7, brows: "furrowed", mouth: "tight" },
        hold: 0,
      },
      { hand: { fingers: "up-out" }, face: { shake: 0.7 }, travel: 0.6, hold: 0 },
    ],
    repeat: 2,
  }),
  draft({
    id: "bien",
    gloss: "BIEN",
    english: "good",
    category: "respuestas",
    words: ["bien", "bueno", "buena", "buen", "buenos", "genial", "barbaro"],
    description: "Puño con el pulgar hacia arriba que avanza un poco, con una sonrisa.",
    steps: [
      {
        hand: { shape: "thumb-up", at: "neutral", palm: "back", fingers: "in" },
        face: { mouth: "smile" },
      },
      { hand: { offset: [0, 0.03, 0.12] } },
    ],
  }),
  draft({
    id: "mal",
    gloss: "MAL",
    english: "bad",
    category: "respuestas",
    words: ["mal", "malo", "mala", "feo", "fea"],
    description: "Puño con el pulgar hacia abajo que baja un poco, con el ceño fruncido.",
    steps: [
      {
        hand: {
          shape: "thumb-up",
          at: "neutral",
          offset: [0, 0.06, 0],
          palm: "forward",
          fingers: "in",
        },
        face: { mouth: "frown", brows: "furrowed" },
      },
      { hand: { offset: [0, -0.08, 0.04] } },
    ],
  }),

  /* ── Personas y familia ─────────────────────────────────────────────────────────── */
  draft({
    id: "yo",
    gloss: "YO",
    english: "I / me",
    category: "personas",
    words: ["yo", "mi", "mio", "mia", "me"],
    description: "El índice señala el propio pecho.",
    steps: [
      {
        hand: {
          shape: "point",
          at: "chest",
          offset: [0, 0.08, 0.1],
          palm: "down",
          fingers: "back",
        },
      },
    ],
  }),
  draft({
    id: "vos",
    gloss: "VOS",
    english: "you",
    category: "personas",
    words: ["vos", "tu", "usted", "te", "ti", "tuyo", "tuya"],
    description: "El índice señala hacia adelante, a quien mira.",
    steps: [
      { hand: { shape: "point", at: "neutral", palm: "in", fingers: "forward" } },
      { hand: { offset: [0, 0, 0.14] } },
    ],
  }),
  draft({
    id: "mama",
    gloss: "MAMÁ",
    english: "mom",
    category: "familia",
    words: ["mama", "mami", "madre"],
    description: "La mano plana toca dos veces la mejilla.",
    steps: [
      {
        hand: { shape: "flat", at: "cheek", offset: [0.04, 0, 0.08], palm: "in", fingers: "up" },
        hold: 0,
      },
      { hand: { offset: [0, 0, 0.02] }, travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
    note: "Seña sin confirmar: revisar forma y lugar.",
  }),
  draft({
    id: "papa",
    gloss: "PAPÁ",
    english: "dad",
    category: "familia",
    words: ["papa", "papi", "padre"],
    description: "Índice y mayor juntos tocan dos veces el mentón.",
    steps: [
      {
        hand: {
          shape: "two-together",
          at: "chin",
          offset: [0.03, 0, 0.12],
          palm: "back",
          fingers: "up-in",
        },
        hold: 0,
      },
      { hand: { offset: [0.03, 0, 0.05] }, travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
    note: "Seña sin confirmar: revisar forma y lugar.",
  }),
  draft({
    id: "hermano",
    gloss: "HERMANO/A",
    english: "brother / sister",
    category: "familia",
    words: ["hermano", "hermana"],
    description: "Los dos índices, uno al lado del otro apuntando al frente, se tocan dos veces.",
    steps: [
      {
        hand: {
          shape: "point",
          at: "center",
          offset: [0.07, 0, 0.06],
          palm: "down",
          fingers: "forward",
        },
        other: "mirror",
        hold: 0,
      },
      { hand: { offset: [0.005, 0, 0.06] }, other: "mirror", travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
  }),
  draft({
    id: "abuelo",
    gloss: "ABUELO/A",
    english: "grandparent",
    category: "familia",
    words: ["abuelo", "abuela", "abu", "nono", "nona"],
    description: "Mano en C desde el mentón que baja, como una barba larga.",
    steps: [
      { hand: { shape: "c", at: "chin", offset: [0, 0, 0.06], palm: "back", fingers: "up" } },
      { hand: { shape: "flat-o", at: "neck", offset: [0, -0.1, 0.14] } },
    ],
    note: "Seña sin confirmar; puede haber una distinta para abuela.",
  }),
  draft({
    id: "bebe",
    gloss: "BEBÉ",
    english: "baby",
    category: "familia",
    words: ["bebe", "bebito", "bebita"],
    description: "Los brazos acunan y se mecen de lado a lado.",
    steps: [
      {
        hand: { shape: "flat", at: "belly", offset: [-0.1, 0.12, 0.08], palm: "up", fingers: "in" },
        other: {
          shape: "flat",
          at: "belly",
          offset: [-0.02, 0.06, 0.12],
          palm: "up",
          fingers: "in",
        },
        face: { mouth: "smile" },
        hold: 0,
      },
      {
        hand: { offset: [0, 0.14, 0.08] },
        other: { offset: [-0.12, 0.08, 0.12] },
        travel: 0.8,
        hold: 0,
      },
    ],
    repeat: 2,
  }),
  draft({
    id: "familia",
    gloss: "FAMILIA",
    english: "family",
    category: "familia",
    words: ["familia"],
    description:
      "Las dos manos, con índice y pulgar en círculo, se abren desde el centro y dibujan una ronda.",
    steps: [
      {
        hand: {
          shape: "pinch",
          at: "center",
          offset: [0.04, 0.04, 0.04],
          palm: "forward",
          fingers: "up",
        },
        other: "mirror",
      },
      { hand: { offset: [0.26, 0.04, 0.14], palm: "in" }, other: "mirror", hold: 0 },
      { hand: { offset: [0.06, 0.04, 0.26], palm: "back" }, other: "mirror" },
    ],
    note: "Seña sin confirmar.",
  }),
  draft({
    id: "amigo",
    gloss: "AMIGO/A",
    english: "friend",
    category: "personas",
    words: ["amigo", "amiga", "compañero", "compañera"],
    description: "Las dos manos se toman frente al pecho y se sacuden juntas.",
    steps: [
      {
        hand: { shape: "c", at: "center", offset: [0.03, 0.06, 0.04], palm: "down", fingers: "in" },
        other: { shape: "c", at: "center", offset: [0.03, -0.01, 0.04], palm: "up", fingers: "in" },
        face: { mouth: "smile" },
        hold: 0,
      },
      {
        hand: { offset: [0.03, 0.02, 0.04] },
        other: { offset: [0.03, -0.05, 0.04] },
        travel: 0.5,
        hold: 0.3,
      },
    ],
    repeat: 2,
  }),

  /* ── Sentimientos ───────────────────────────────────────────────────────────────── */
  draft({
    id: "feliz",
    gloss: "FELIZ",
    english: "happy",
    category: "sentimientos",
    words: ["feliz", "contento", "contenta", "alegre", "alegria"],
    description: "Las dos manos planas rozan el pecho hacia arriba, con una sonrisa grande.",
    steps: [
      {
        hand: {
          shape: "flat",
          at: "chest",
          offset: [0.12, -0.06, 0.03],
          palm: "back",
          fingers: "in-up",
        },
        other: "mirror",
        face: { mouth: "smile", brows: "raised" },
        hold: 0,
      },
      { hand: { offset: [0.12, 0.1, 0.1] }, other: "mirror", travel: 0.7, hold: 0 },
    ],
    repeat: 2,
  }),
  draft({
    id: "triste",
    gloss: "TRISTE",
    english: "sad",
    category: "sentimientos",
    words: ["triste", "tristeza", "llorar", "llora", "lloro"],
    description: "Las manos abiertas bajan por delante de la cara, con cejas y boca caídas.",
    steps: [
      {
        hand: { shape: "open", at: "eye", offset: [0.05, 0.04, 0.12], palm: "back", fingers: "up" },
        other: "mirror",
        face: { brows: "sad", mouth: "frown" },
      },
      { hand: { at: "chin", offset: [0.19, -0.06, 0.12] }, other: "mirror", travel: 1.4 },
    ],
  }),
  draft({
    id: "enojado",
    gloss: "ENOJADO/A",
    english: "angry",
    category: "sentimientos",
    words: ["enojado", "enojada", "enojo", "furioso", "furiosa", "bronca"],
    description: "Mano en garra frente a la cara que se cierra con fuerza, ceño fruncido.",
    steps: [
      {
        hand: { shape: "claw", at: "nose", offset: [0.04, 0, 0.14], palm: "back", fingers: "up" },
        face: { brows: "furrowed", mouth: "frown" },
      },
      { hand: { shape: "bent-all", offset: [0.04, -0.05, 0.2] } },
    ],
  }),
  draft({
    id: "miedo",
    gloss: "MIEDO",
    english: "afraid",
    category: "sentimientos",
    words: ["miedo", "asustado", "asustada", "susto", "temor"],
    description: "Las dos manos abiertas tiemblan frente al pecho, cejas arriba y boca abierta.",
    steps: [
      {
        hand: {
          shape: "open",
          at: "chest",
          offset: [0.16, 0.04, 0.12],
          palm: "back",
          fingers: "in-up",
        },
        other: "mirror",
        face: { brows: "raised", mouth: "open" },
        hold: 0,
      },
      { hand: { offset: [0.11, 0.04, 0.12] }, other: "mirror", travel: 0.35, hold: 0 },
      { hand: { offset: [0.16, 0.04, 0.12] }, other: "mirror", travel: 0.35, hold: 0 },
    ],
    repeat: 2,
  }),
  draft({
    id: "amor",
    gloss: "AMOR",
    english: "love",
    category: "sentimientos",
    words: ["amor", "amar", "amo", "cariño"],
    description: "Los dos puños se cruzan sobre el corazón, como un abrazo.",
    steps: [
      {
        hand: {
          shape: "fist",
          at: "chest",
          offset: [-0.1, 0.06, 0.1],
          palm: "back",
          fingers: "in-up",
        },
        other: {
          shape: "fist",
          at: "chest",
          offset: [-0.1, 0.02, 0.05],
          palm: "back",
          fingers: "in-up",
        },
        face: { mouth: "smile" },
        hold: 1.6,
      },
    ],
    note: "También sale de la frase «te quiero»; para pedir algo está QUERER.",
  }),

  /* ── Acciones ───────────────────────────────────────────────────────────────────── */
  draft({
    id: "jugar",
    gloss: "JUGAR",
    english: "play",
    category: "acciones",
    words: ["jugar", "juego", "juegos", "jugamos", "juega", "jugas", "jugando", "juguemos"],
    description: "Las dos manos, con pulgar y meñique estirados, giran la muñeca varias veces.",
    steps: [
      {
        hand: { shape: "thumb-pinky", at: "neutral", palm: "back", fingers: "up" },
        other: "mirror",
        face: { mouth: "smile" },
        hold: 0,
      },
      { hand: { palm: "in", fingers: "up-forward" }, other: "mirror", travel: 0.5, hold: 0 },
    ],
    repeat: 3,
    note: "Seña sin confirmar.",
  }),
  draft({
    id: "comer",
    gloss: "COMER",
    english: "eat",
    category: "acciones",
    words: ["comer", "come", "comes", "comemos", "comida", "comiendo", "comio"],
    description: "Las puntas de los dedos juntas van a la boca dos veces.",
    steps: [
      {
        hand: {
          shape: "flat-o",
          at: "mouth",
          offset: [0.04, -0.06, 0.2],
          palm: "down",
          fingers: "back",
        },
        hold: 0,
      },
      { hand: { offset: [0.02, -0.04, 0.1] }, face: { mouth: "open" }, travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
  }),
  draft({
    id: "tomar",
    gloss: "TOMAR",
    english: "drink",
    category: "acciones",
    words: ["tomar", "beber", "tomo", "toma", "tomamos", "bebida"],
    description: "Mano en C, como sosteniendo un vaso, que se inclina hacia la boca.",
    steps: [
      {
        hand: {
          shape: "c",
          at: "chin",
          offset: [0.08, -0.06, 0.16],
          palm: "in",
          fingers: "forward",
        },
      },
      {
        hand: { at: "mouth", offset: [0.06, -0.02, 0.14], fingers: "up-forward" },
        face: { mouth: "round" },
      },
    ],
    note: "«Bebe» sin tilde se toma como el verbo; «bebé» con tilde es BEBÉ.",
  }),
  draft({
    id: "dormir",
    gloss: "DORMIR",
    english: "sleep",
    category: "acciones",
    words: ["dormir", "duermo", "duerme", "dormimos", "sueño", "dormido", "dormida", "durmiendo"],
    description: "La mano plana se apoya en la mejilla y la cabeza se inclina sobre ella.",
    steps: [
      { hand: { shape: "flat", at: "cheek", offset: [0.06, 0, 0.1], palm: "in", fingers: "up" } },
      { hand: { offset: [0.03, 0.02, 0.03] }, face: { tilt: 0.9, mouth: "tight" }, hold: 1.8 },
    ],
  }),
  draft({
    id: "mirar",
    gloss: "MIRAR",
    english: "look",
    category: "acciones",
    words: ["mirar", "miro", "mira", "miramos", "ver", "veo", "ves", "vemos", "vi", "miren"],
    description: "Índice y mayor en V salen desde el ojo hacia adelante.",
    steps: [
      {
        hand: {
          shape: "two-apart",
          at: "eye",
          offset: [0.04, -0.04, 0.1],
          palm: "back",
          fingers: "up",
        },
      },
      { hand: { at: "front", offset: [0, 0.3, 0.02], palm: "down", fingers: "forward" } },
    ],
  }),
  draft({
    id: "venir",
    gloss: "VENIR",
    english: "come",
    category: "acciones",
    words: ["venir", "veni", "vengo", "viene", "vienen", "vengan", "venis"],
    description: "La mano, palma arriba, llama desde adelante hacia el cuerpo.",
    steps: [
      { hand: { shape: "flat", at: "front", palm: "up", fingers: "forward" } },
      {
        hand: {
          shape: "bent-flat",
          at: "neutral",
          offset: [-0.06, 0.04, -0.06],
          fingers: "up-forward",
        },
      },
    ],
  }),
  draft({
    id: "ir",
    gloss: "IR",
    english: "go",
    category: "acciones",
    words: ["ir", "voy", "vas", "va", "vamos", "van", "vayan", "anda"],
    description: "El índice sale desde el pecho y apunta hacia adelante y afuera.",
    steps: [
      {
        hand: { shape: "point", at: "chest", offset: [0.1, 0.06, 0.14], palm: "in", fingers: "up" },
      },
      { hand: { at: "front", offset: [0.14, 0, 0.04], palm: "down", fingers: "forward-out" } },
    ],
  }),
  draft({
    id: "ayudar",
    gloss: "AYUDAR",
    english: "help",
    category: "acciones",
    words: ["ayudar", "ayuda", "ayudo", "ayudame", "ayudas", "ayudamos", "auxilio"],
    description: "El puño con el pulgar arriba se apoya en la otra palma y suben juntos.",
    steps: [
      {
        hand: {
          shape: "thumb-up",
          at: "center",
          offset: [0.02, 0.02, 0.04],
          palm: "back",
          fingers: "in",
        },
        other: {
          shape: "flat",
          at: "center",
          offset: [0, -0.07, 0.04],
          palm: "up",
          fingers: "in-forward",
        },
      },
      { hand: { offset: [0.02, 0.16, 0.08] }, other: { offset: [0, 0.07, 0.08] } },
    ],
    note: "Seña sin confirmar.",
  }),
  draft({
    id: "querer",
    gloss: "QUERER",
    english: "want",
    category: "acciones",
    words: ["querer", "quiero", "quiere", "queres", "queremos", "quieren", "deseo"],
    description: "Las dos manos en garra, palmas arriba, tiran hacia el cuerpo.",
    steps: [
      {
        hand: {
          shape: "claw",
          at: "front",
          offset: [0.04, -0.06, 0],
          palm: "up",
          fingers: "forward",
        },
        other: "mirror",
      },
      { hand: { at: "neutral", offset: [0, -0.06, -0.08] }, other: "mirror" },
    ],
    note: "Seña sin confirmar.",
  }),
  draft({
    id: "terminar",
    gloss: "TERMINAR",
    english: "finished",
    category: "acciones",
    words: ["terminar", "termino", "termine", "fin", "listo", "lista", "basta"],
    description: "Las dos manos abiertas, palmas hacia el cuerpo, giran de golpe hacia afuera.",
    steps: [
      {
        hand: { shape: "open", at: "neutral", offset: [0, 0.06, 0], palm: "back", fingers: "up" },
        other: "mirror",
      },
      {
        hand: { offset: [0.12, 0, 0.04], palm: "forward", fingers: "up-out" },
        other: "mirror",
        travel: 0.6,
      },
    ],
    note: "Seña sin confirmar.",
  }),

  /* ── Cosas y lugares ────────────────────────────────────────────────────────────── */
  draft({
    id: "agua",
    gloss: "AGUA",
    english: "water",
    category: "cosas",
    words: ["agua", "aguita"],
    description: "Tres dedos separados (índice, mayor y anular) tocan dos veces el mentón.",
    steps: [
      {
        hand: {
          shape: "three-apart",
          at: "chin",
          offset: [0.02, 0.02, 0.14],
          palm: "in",
          fingers: "up",
        },
        hold: 0,
      },
      { hand: { offset: [0.02, 0.02, 0.06] }, travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
    note: "Seña sin confirmar; puede corresponder a otra lengua de señas.",
  }),
  draft({
    id: "casa",
    gloss: "CASA",
    english: "house",
    category: "cosas",
    words: ["casa", "casita", "hogar"],
    description: "Las puntas de las dos manos planas se juntan arriba formando un techo.",
    steps: [
      {
        hand: {
          shape: "flat",
          at: "center",
          offset: [0.07, 0.3, 0.02],
          palm: "in-down",
          fingers: "up-in",
        },
        other: "mirror",
        hold: 1.4,
      },
      { hand: { offset: [0.2, 0.12, 0.02], palm: "in", fingers: "up" }, other: "mirror" },
    ],
  }),
  draft({
    id: "escuela",
    gloss: "ESCUELA",
    english: "school",
    category: "cosas",
    words: ["escuela", "colegio", "cole", "jardin", "clase"],
    description: "La mano dominante palmea dos veces sobre la otra palma.",
    steps: [
      {
        hand: {
          shape: "flat",
          at: "center",
          offset: [0.02, 0.12, 0.06],
          palm: "down",
          fingers: "in-forward",
        },
        other: {
          shape: "flat",
          at: "center",
          offset: [0.02, -0.06, 0.06],
          palm: "up",
          fingers: "in-forward",
        },
        hold: 0,
      },
      { hand: { offset: [0.02, 0.01, 0.06] }, travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
    note: "Seña sin confirmar; puede corresponder a otra lengua de señas.",
  }),
  draft({
    id: "perro",
    gloss: "PERRO",
    english: "dog",
    category: "cosas",
    words: ["perro", "perra", "perrito", "perrita", "cachorro"],
    description: "La mano plana palmea dos veces al costado, como llamando al perro.",
    steps: [
      {
        hand: {
          shape: "flat",
          at: "side",
          offset: [-0.1, -0.3, 0.04],
          palm: "in",
          fingers: "down",
        },
        hold: 0,
      },
      { hand: { offset: [-0.2, -0.3, 0.02] }, travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
    note: "Seña sin confirmar.",
  }),
  draft({
    id: "gato",
    gloss: "GATO",
    english: "cat",
    category: "cosas",
    words: ["gato", "gata", "gatito", "gatita", "michi"],
    description: "Índice y pulgar se juntan en la mejilla y tiran hacia afuera, como bigotes.",
    steps: [
      {
        hand: {
          shape: "pinch",
          at: "cheek",
          offset: [-0.06, -0.02, 0.12],
          palm: "in",
          fingers: "up",
        },
        hold: 0,
      },
      { hand: { offset: [0.14, 0, 0.12] }, travel: 0.6, hold: 0.4 },
    ],
    repeat: 2,
  }),

  /* ── Descripciones ──────────────────────────────────────────────────────────────── */
  draft({
    id: "grande",
    gloss: "GRANDE",
    english: "big",
    category: "descripciones",
    words: ["grande", "grandes", "enorme", "gigante", "mucho", "mucha", "muchos", "muchas"],
    description: "Las dos manos se separan a lo ancho, con las cejas levantadas.",
    steps: [
      {
        hand: {
          shape: "c",
          at: "center",
          offset: [0.08, 0.04, 0.06],
          palm: "in",
          fingers: "forward",
        },
        other: "mirror",
        face: { brows: "raised", mouth: "round" },
      },
      { hand: { offset: [0.42, 0.08, 0.06] }, other: "mirror" },
    ],
  }),
  draft({
    id: "chico",
    gloss: "CHICO",
    english: "small",
    category: "descripciones",
    words: ["chico", "chica", "chiquito", "chiquita", "pequeño", "pequeña", "poco", "poquito"],
    description: "Las dos manos planas se acercan, palmas enfrentadas, dejando un espacio chico.",
    steps: [
      {
        hand: {
          shape: "flat",
          at: "center",
          offset: [0.2, 0.04, 0.08],
          palm: "in",
          fingers: "forward",
        },
        other: "mirror",
        face: { mouth: "tight" },
      },
      { hand: { offset: [0.07, 0.04, 0.08] }, other: "mirror" },
    ],
  }),
  draft({
    id: "mas",
    gloss: "MÁS",
    english: "more",
    category: "descripciones",
    words: ["mas", "otro", "otra", "tambien"],
    description: "Las puntas de las dos manos en pico se tocan dos veces frente al pecho.",
    steps: [
      {
        hand: {
          shape: "flat-o",
          at: "center",
          offset: [0.12, 0.04, 0.06],
          palm: "down",
          fingers: "in",
        },
        other: "mirror",
        hold: 0,
      },
      { hand: { offset: [0.07, 0.04, 0.06] }, other: "mirror", travel: 0.5, hold: 0.4 },
    ],
    repeat: 2,
    note: "Seña sin confirmar; puede corresponder a otra lengua de señas.",
  }),

  /* ── Preguntas ──────────────────────────────────────────────────────────────────── */
  draft({
    id: "que",
    gloss: "QUÉ",
    english: "what",
    category: "preguntas",
    words: ["que", "cual"],
    description: "Las dos manos abiertas, palmas arriba, se sacuden un poco; ceño fruncido.",
    steps: [
      {
        hand: {
          shape: "open",
          at: "neutral",
          offset: [0.04, -0.04, 0.04],
          palm: "up",
          fingers: "forward",
        },
        other: "mirror",
        face: { brows: "furrowed", tilt: 0.3 },
        hold: 0,
      },
      { hand: { offset: [0.12, -0.04, 0.04] }, other: "mirror", travel: 0.5, hold: 0 },
    ],
    repeat: 2,
    note: "Solo se usa cuando la palabra lleva tilde o va entre signos de pregunta.",
  }),
  draft({
    id: "donde",
    gloss: "DÓNDE",
    english: "where",
    category: "preguntas",
    words: ["donde", "adonde"],
    description: "El índice hacia arriba se mueve de lado a lado, con el ceño fruncido.",
    steps: [
      {
        hand: {
          shape: "point",
          at: "neutral",
          offset: [-0.06, 0.12, 0.04],
          palm: "forward",
          fingers: "up",
        },
        face: { brows: "furrowed" },
        hold: 0,
      },
      { hand: { offset: [0.08, 0.12, 0.04] }, travel: 0.5, hold: 0 },
    ],
    repeat: 2,
    note: "Se parece a NO: revisar cómo se diferencian.",
  }),
];

const BY_ID = new Map(LEXICON.map((sign) => [sign.id, sign]));

export const lexiconSign = (id: string): SignDefinition | undefined => BY_ID.get(id);
