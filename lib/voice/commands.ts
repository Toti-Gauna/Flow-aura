import type { Locale } from "@/lib/i18n/locales";
import { normalize } from "@/lib/search/normalize";

import { isNumberToken, parseDuration } from "./numbers";

/**
 * Comandos de voz: de lo que entendió el reconocimiento de voz (un texto libre, con sus
 * errores) a una orden tipada. Lógica pura, sin DOM: quien la ejecuta es
 * components/voice/voice-actions.ts. Detalle en docs/VOICE.md.
 */

/** Pantallas a las que se puede ir por voz, con su ruta real (sin prefijo de idioma). */
export const VOICE_SECTIONS = {
  home: "/home",
  live: "/live",
  search: "/search",
  // Aura es el hub de juegos; "mi aura" abre la gamificación, que vive en la cuenta.
  aura: "/aura",
  "my-aura": "/cuenta/aura",
  "my-list": "/my-list",
  kids: "/kids",
  profiles: "/perfiles",
  account: "/cuenta",
  games: "/aura",
  "aura-flow": "/games/aura-flow",
  party: "/party",
  gestures: "/gestos",
} as const;

export type VoiceSection = keyof typeof VOICE_SECTIONS;
export type VoiceDirection = "up" | "down" | "left" | "right";
export type VoiceScroll = "up" | "down" | "top" | "bottom";

export type VoicePlayerAction =
  | "play"
  | "pause"
  | "mute"
  | "unmute"
  | "volume-up"
  | "volume-down"
  | "fullscreen-on"
  | "fullscreen-off"
  | "next-episode"
  | "captions"
  | "channel-up"
  | "channel-down";

export type VoiceCommand =
  | { type: "navigate"; section: VoiceSection }
  /** Buscar un texto en el catálogo. */
  | { type: "search"; query: string }
  /** Abrir la ficha de un título por su nombre. */
  | { type: "open"; query: string }
  /** Reproducir un título por su nombre. */
  | { type: "play-title"; query: string }
  | { type: "back" }
  | { type: "scroll"; direction: VoiceScroll }
  | { type: "focus"; direction: VoiceDirection }
  | { type: "select" }
  | { type: "player"; action: VoicePlayerAction }
  /** Segundos a saltar: positivo adelanta, negativo retrocede. */
  | { type: "seek"; seconds: number }
  | { type: "gestures"; on: boolean }
  | { type: "help" }
  | { type: "stop-listening" };

/** Salto del player cuando no se dice cuánto ("adelantar"). */
export const DEFAULT_SEEK_SECONDS = 10;

export interface VoiceInterpretation {
  command: VoiceCommand | null;
  /** La frase empezó con la palabra de activación ("aura, pausá"). */
  hasWakeWord: boolean;
  /** Lo que se interpretó: normalizado, sin la palabra de activación ni las muletillas. */
  text: string;
}

/* ── Palabras ───────────────────────────────────────────────────────────────────────── */

/** "Aura" y cómo la suele escribir el reconocimiento cuando la oye mal. */
const WAKE_WORDS = ["aura", "laura", "aula", "awra", "ora"];
/** Lo que se dice antes de la palabra de activación ("hey aura", "che, aura"). */
const WAKE_LEADS = ["hey", "ey", "ok", "okay", "okey", "hola", "che", "oye", "hi", "hello"];

/** Muletillas y cortesías al principio de la frase (de más larga a más corta). */
const LEAD_FILLERS: Readonly<Record<Locale, readonly string[]>> = {
  es: [
    "me podrias",
    "me podes",
    "me puedes",
    "por favor",
    "a ver",
    "podrias",
    "podes",
    "puedes",
    "porfa",
    "porfis",
    "bueno",
    "hola",
    "che",
    "oye",
    "dale",
    "okey",
    "okay",
    "ok",
    "eh",
    "em",
  ],
  en: [
    "i would like to",
    "i d like to",
    "i want to",
    "could you",
    "would you",
    "can you",
    "will you",
    "please",
    "let s",
    "hello",
    "okay",
    "just",
    "hey",
    "now",
    "ok",
    "hi",
    "um",
    "uh",
  ],
};

const TAIL_FILLERS: Readonly<Record<Locale, readonly string[]>> = {
  es: ["por favor", "porfa", "porfis", "gracias", "ahora", "ya"],
  en: ["please", "thanks", "thank you", "now"],
};

/** Lo que sobra al principio de una búsqueda: "buscá a Darín", "search for Dune". */
const QUERY_LEADS: Readonly<Record<Locale, readonly string[]>> = {
  es: ["a", "por"],
  en: ["for", "up"],
};

/* ── Frases exactas ─────────────────────────────────────────────────────────────────── */

type Rule = readonly [pattern: RegExp, command: VoiceCommand];

/** La frase entera tiene que calzar: una palabra suelta dentro de un título no dispara nada. */
function whole(pattern: string): RegExp {
  return new RegExp(`^(?:${pattern})$`);
}

const player = (action: VoicePlayerAction): VoiceCommand => ({ type: "player", action });
const focus = (direction: VoiceDirection): VoiceCommand => ({ type: "focus", direction });
const scroll = (direction: VoiceScroll): VoiceCommand => ({ type: "scroll", direction });

/** "… el video", "… la película": el objeto opcional de play y pausa. */
const ES_OBJECT =
  "(?: (?:el|la|lo|esto))?(?: (?:video|pelicula|peli|serie|capitulo|episodio|programa|reproduccion))?";
const EN_OBJECT =
  "(?: (?:it|this|that|playback|playing|(?:the )?(?:video|movie|film|show|episode)))?";

const ES_RULES: readonly Rule[] = [
  [
    whole(
      "ayuda|ayudame|necesito ayuda|que (?:le |te )?puedo (?:decir|decirte|decirle|hacer|pedir)|" +
        "que (?:podes|puedes) hacer|que (?:comandos|ordenes) (?:hay|tenes|tienes|existen)|" +
        "(?:(?:ver|mostrar|mostrame|lista de) )?(?:los )?comandos(?: de voz)?|" +
        "como (?:funciona|se usa)(?: esto| la voz)?",
    ),
    { type: "help" },
  ],
  [
    whole(
      "(?:deja|dejar|dejes) de escuchar(?:me)?|no (?:me )?escuches(?: mas)?|basta de escuchar|" +
        "(?:apaga|apagar|desactiva|desactivar|cerra|cerrar|corta|cortar|saca|sacar) (?:el )?(?:microfono|micro|mic)|" +
        "(?:apaga|apagar|desactiva|desactivar|saca|sacar) (?:la |los |el )?(?:voz|comandos de voz|control por voz)|" +
        "chau|adios",
    ),
    { type: "stop-listening" },
  ],
  // Player.
  [
    whole(
      "(?:(?:dale|darle|pone|poner|ponele) )?play|" +
        "(?:sacar|saca|sacale|quitar|quita|quitale) (?:la )?pausa|" +
        `(?:reproducir|reproduci|reproduce|reproducilo|continuar|continua|seguir|segui|sigue|reanudar|reanuda|despausar|despausa|despausalo)${ES_OBJECT}`,
    ),
    player("play"),
  ],
  [
    whole(
      "(?:(?:pone|poner|ponele|ponelo|ponela) )?(?:en )?pausa|" +
        `(?:pausar|pausalo|pausala|pausa|parar|paralo|parala|para|frenar|frena|frenalo|detener|detene|deten|detenelo|stop|espera|esperar)${ES_OBJECT}`,
    ),
    player("pause"),
  ],
  [
    whole(
      "silencio|silenciar|silencia|silencialo|mute|mutear|mutea|mutealo|sin sonido|sin volumen|" +
        "(?:sacar|saca|sacale|quitar|quita|quitale|apagar|apaga) (?:el )?(?:sonido|audio|volumen)",
    ),
    player("mute"),
  ],
  [
    whole(
      "(?:activar|activa|prender|prende|poner|pone|ponele|devolver|devolve|encender|encende) (?:el )?(?:sonido|audio)|" +
        "con sonido|desmutear|desmutea|unmute|" +
        "(?:sacar|saca|sacale|quitar|quita|quitale) (?:el )?(?:silencio|mute)",
    ),
    player("unmute"),
  ],
  [
    whole(
      "(?:subir|subi|sube|subile|subele|aumentar|aumenta|levantar|levanta) (?:un poco )?(?:el )?volumen(?: un poco)?|" +
        "mas (?:volumen|fuerte|alto)|volumen (?:arriba|mas alto|mas fuerte)",
    ),
    player("volume-up"),
  ],
  [
    whole(
      "(?:bajar|baja|bajale|bajarle|reducir|reduce|disminuir|disminui) (?:un poco )?(?:el )?volumen(?: un poco)?|" +
        "menos (?:volumen|fuerte)|mas (?:bajo|bajito|despacio)|volumen (?:abajo|mas bajo)",
    ),
    player("volume-down"),
  ],
  [
    whole(
      "(?:salir|sali|sal|sacar|saca|quitar|quita|cerrar|cerra|desactivar|desactiva) (?:de )?(?:la )?pantalla completa|" +
        "achicar|achica|minimizar|minimiza|(?:modo )?ventana",
    ),
    player("fullscreen-off"),
  ],
  [
    whole(
      "(?:(?:poner|pone|ponelo|activar|activa|abrir|abri|ver|entrar|entra|ir|anda) )?(?:en |a )?(?:la )?pantalla completa|" +
        "agrandar|agranda|maximizar|maximiza|full ?screen",
    ),
    player("fullscreen-on"),
  ],
  [
    whole(
      "(?:siguiente|proximo) canal|canal siguiente|(?:subir|subi|cambiar|cambia) (?:de )?canal",
    ),
    player("channel-up"),
  ],
  [whole("canal anterior|anterior canal|(?:bajar|baja) (?:de )?canal"), player("channel-down")],
  [
    whole(
      "(?:(?:ir|anda|pasar|pasa|saltar|salta|poner|pone|reproducir|reproduci|ver) )?(?:al |el )?(?:siguiente|proximo)(?: (?:episodio|capitulo))?|" +
        "(?:episodio|capitulo) siguiente",
    ),
    player("next-episode"),
  ],
  [
    whole(
      "(?:(?:activar|activa|poner|pone|sacar|saca|quitar|quita|desactivar|desactiva|mostrar|mostra) )?(?:los )?subtitulos",
    ),
    player("captions"),
  ],
  // Gestos.
  [
    whole(
      "(?:desactivar|desactiva|apagar|apaga|sacar|saca|quitar|quita|deshabilitar|deshabilita) (?:los |el control por |control por )?gestos|sin gestos",
    ),
    { type: "gestures", on: false },
  ],
  [
    whole(
      "(?:activar|activa|prender|prende|encender|encende|enciende|habilitar|habilita|poner|pone|usar|usa) (?:los |el control por |control por )?gestos|" +
        "gestos|control por gestos",
    ),
    { type: "gestures", on: true },
  ],
  // Página.
  [
    whole(
      "(?:(?:ir|anda|ve|volver|volve|subir|subi) )?(?:al principio|al comienzo|arriba de todo|al tope)",
    ),
    scroll("top"),
  ],
  [whole("(?:(?:ir|anda|ve|bajar|baja) )?(?:al final|abajo de todo|al fondo)"), scroll("bottom")],
  [
    whole(
      "(?:bajar|baja|bajando|seguir bajando|mas abajo)(?: (?:la )?(?:pagina|pantalla))?|" +
        "(?:scroll|scrollear|scrollea|desplazar|desplaza)(?: (?:hacia|para))? abajo",
    ),
    scroll("down"),
  ],
  [
    whole(
      "(?:subir|subi|sube|mas arriba)(?: (?:la )?(?:pagina|pantalla))?|" +
        "(?:scroll|scrollear|scrollea|desplazar|desplaza)(?: (?:hacia|para))? arriba",
    ),
    scroll("up"),
  ],
  [
    whole(
      "(?:(?:ir|anda|ve|volver|volve|vuelve) )?(?:(?:para|hacia) )?atras|volver|volve|vuelve|regresar|regresa|" +
        "cerrar|cerra|cierra|salir|sali|sal|cancelar|cancela|" +
        "(?:volver|volve|vuelve|regresar|regresa) (?:a )?(?:la )?(?:pantalla |pagina )?anterior",
    ),
    { type: "back" },
  ],
  [
    whole(
      "seleccionar|selecciona|seleccionalo|ok|okey|okay|aceptar|acepta|elegir|elegi|elige|entrar|entra|enter|" +
        "clic|click|abrir|abri|abre|abrilo|dale|este|esta|ese|esa|" +
        "(?:abrir|abri|abre|elegir|elegi|elige|seleccionar|selecciona) (?:este|esta|esto|ese|esa|eso)",
    ),
    { type: "select" },
  ],
];

const EN_RULES: readonly Rule[] = [
  [
    whole(
      "help|help me|i need help|what can i (?:say|do|ask)|what can you do|" +
        "(?:(?:show|list|show me) )?(?:the )?(?:voice )?commands|how does (?:this|it|voice) work",
    ),
    { type: "help" },
  ],
  [
    whole(
      "stop listening|(?:turn off|disable|switch off|stop) (?:the )?(?:microphone|mic|voice|voice control|voice commands)|" +
        "(?:microphone|mic|voice) off|goodbye|bye",
    ),
    { type: "stop-listening" },
  ],
  // Player.
  [
    whole(
      `(?:play|resume|continue|unpause|keep playing|start playing|hit play|press play)${EN_OBJECT}`,
    ),
    player("play"),
  ],
  [
    whole(`(?:pause|stop|hold on|wait|freeze|halt|hit pause|press pause)${EN_OBJECT}`),
    player("pause"),
  ],
  [
    whole(
      "mute|silence|quiet|sound off|no sound|(?:mute|silence) (?:it|the (?:sound|audio|volume|video|tv))|" +
        "(?:turn|switch) off (?:the )?(?:sound|audio)|(?:turn|switch) (?:the )?(?:sound|audio) off",
    ),
    player("mute"),
  ],
  [
    whole(
      "unmute|unmute (?:it|the (?:sound|audio|video|tv))|sound on|" +
        "(?:turn|switch) on (?:the )?(?:sound|audio)|(?:turn|switch) (?:the )?(?:sound|audio) (?:back )?on",
    ),
    player("unmute"),
  ],
  [
    whole(
      "volume up|louder|(?:turn|crank) it up|(?:turn up|raise|increase) (?:the )?volume|" +
        "turn (?:the )?volume up|more volume|make it louder",
    ),
    player("volume-up"),
  ],
  [
    whole(
      "volume down|quieter|softer|turn it down|(?:turn down|lower|decrease|reduce) (?:the )?volume|" +
        "turn (?:the )?volume down|less volume|make it quieter",
    ),
    player("volume-down"),
  ],
  [
    whole(
      "(?:exit|leave|close|quit|stop|turn off|disable) full ?screen|full ?screen off|minimi[sz]e|windowed",
    ),
    player("fullscreen-off"),
  ],
  [
    whole(
      "(?:(?:go|enter|open|make it|switch to|turn on|enable) )?full ?screen|full ?screen on|maximi[sz]e",
    ),
    player("fullscreen-on"),
  ],
  [whole("next channel|channel up|change (?:the )?channel"), player("channel-up")],
  [whole("previous channel|last channel|channel down"), player("channel-down")],
  [
    whole(
      "(?:(?:play|go to|skip to|watch) )?(?:the )?next(?: (?:episode|one|chapter))?|skip (?:this |the )?episode",
    ),
    player("next-episode"),
  ],
  [
    whole(
      "(?:(?:turn on|turn off|enable|disable|show|hide|toggle) )?(?:the )?(?:subtitles|captions|closed captions)(?: on| off)?",
    ),
    player("captions"),
  ],
  // Gestos.
  [
    whole(
      "(?:turn off|disable|stop|deactivate|switch off) (?:the )?(?:gestures|gesture control|hand gestures)|" +
        "(?:turn|switch) (?:the )?gestures off|gestures off|no gestures",
    ),
    { type: "gestures", on: false },
  ],
  [
    whole(
      "(?:turn on|enable|start|activate|switch on|use) (?:the )?(?:gestures|gesture control|hand gestures)|" +
        "(?:turn|switch) (?:the )?gestures on|gestures on|gestures|gesture control",
    ),
    { type: "gestures", on: true },
  ],
  // Página.
  [
    whole("(?:(?:scroll|go|back) )?(?:to )?(?:the )?top(?: of the page)?|scroll to the beginning"),
    scroll("top"),
  ],
  [
    whole("(?:(?:scroll|go) )?(?:to )?(?:the )?bottom(?: of the page)?|(?:scroll|go) to the end"),
    scroll("bottom"),
  ],
  [whole("scroll|keep scrolling|(?:scroll|page)(?: the page)? down|lower"), scroll("down")],
  [whole("(?:scroll|page)(?: the page)? up|higher"), scroll("up")],
  [
    whole(
      "(?:go )?back|go backwards?|return|close|(?:close|dismiss) (?:it|this|that)|exit|cancel|dismiss|leave|" +
        "(?:(?:go|go back|back|return) (?:to )?(?:the )?)?previous (?:page|screen)",
    ),
    { type: "back" },
  ],
  [
    whole(
      "select|ok|okay|enter|choose|click|open|confirm|press|tap|this one|that one|" +
        "(?:select|choose|click|open|press|tap) (?:it|this|that|this one|that one)",
    ),
    { type: "select" },
  ],
];

const RULES: Readonly<Record<Locale, readonly Rule[]>> = { es: ES_RULES, en: EN_RULES };

/** Mover el foco: "arriba", "andá a la derecha", "move left". */
const FOCUS: Readonly<Record<Locale, RegExp>> = {
  es: whole(
    "(?:(?:mover|move|mueve|ir|anda|ve|foco|(?:mover|move|mueve) el foco) )?(?:(?:a|hacia|para) )?(?:la )?(izquierda|derecha|arriba|abajo)",
  ),
  en: whole("(?:(?:move|go|focus|navigate) )?(?:to the )?(up|down|left|right)"),
};

const DIRECTIONS: Readonly<Record<string, VoiceDirection>> = {
  izquierda: "left",
  derecha: "right",
  arriba: "up",
  abajo: "down",
  left: "left",
  right: "right",
  up: "up",
  down: "down",
};

/* ── Secciones ──────────────────────────────────────────────────────────────────────── */

interface NavGrammar {
  /** Verbos de "ir a" (opcionales: "inicio" solo también vale). */
  verbs: RegExp;
  /** Artículos y preposiciones entre el verbo y la sección. */
  links: readonly string[];
  /** "… page", "… section": lo que sobra al final. */
  tails: readonly string[];
  aliases: Readonly<Record<string, VoiceSection>>;
  /** Solo con verbo: sueltas significan otra cosa ("gestos" prende los gestos). */
  verbOnly: readonly string[];
}

const NAV: Readonly<Record<Locale, NavGrammar>> = {
  es: {
    verbs:
      /^(?:quiero ir|ir|anda|andate|ve|vamos|vayamos|llevame|llevanos|abrir|abri|abre|mostrar|mostrame|mostra|muestra|muestrame|ver|entrar|entra|volver|volve|vuelve|pasar|pasa|cambiar|cambia|navegar|navega|poner|pone|poneme|ponme) /,
    links: [
      "a la",
      "a los",
      "a las",
      "a el",
      "al",
      "a",
      "en",
      "la",
      "el",
      "los",
      "las",
      "de",
      "seccion",
      "pantalla",
      "pagina",
    ],
    tails: [],
    aliases: {
      inicio: "home",
      home: "home",
      principal: "home",
      portada: "home",
      casa: "home",
      "pantalla principal": "home",
      "pagina principal": "home",
      "en vivo": "live",
      vivo: "live",
      "tv en vivo": "live",
      "tele en vivo": "live",
      "television en vivo": "live",
      television: "live",
      tele: "live",
      tv: "live",
      canales: "live",
      directo: "live",
      "en directo": "live",
      guia: "live",
      live: "live",
      buscar: "search",
      busqueda: "search",
      buscador: "search",
      search: "search",
      aura: "aura",
      "tu aura": "my-aura",
      "mi aura": "my-aura",
      "mis logros": "my-aura",
      "mi nivel": "my-aura",
      "mi lista": "my-list",
      lista: "my-list",
      "my list": "my-list",
      favoritos: "my-list",
      "mis favoritos": "my-list",
      guardados: "my-list",
      kids: "kids",
      ninos: "kids",
      chicos: "kids",
      infantil: "kids",
      infantiles: "kids",
      "para chicos": "kids",
      perfiles: "profiles",
      perfil: "profiles",
      "mi perfil": "profiles",
      "cambiar de perfil": "profiles",
      "cambiar perfil": "profiles",
      "elegir perfil": "profiles",
      cuenta: "account",
      "mi cuenta": "account",
      ajustes: "account",
      configuracion: "account",
      juegos: "games",
      juego: "games",
      jugar: "games",
      games: "games",
      "aura flow": "aura-flow",
      "watch party": "party",
      party: "party",
      fiesta: "party",
      gestos: "gestures",
      sandbox: "gestures",
      "jugar con las manos": "gestures",
    },
    verbOnly: ["gestos"],
  },
  en: {
    verbs:
      /^(?:go back to|go to|go|take me to|bring me to|open|show me|show|navigate to|switch to|bring up|head to|jump to|back to|return to|visit) /,
    links: ["to the", "the", "my", "to"],
    tails: ["page", "section", "screen", "tab"],
    aliases: {
      home: "home",
      "home page": "home",
      main: "home",
      "main page": "home",
      start: "home",
      live: "live",
      "live tv": "live",
      tv: "live",
      channels: "live",
      "live channels": "live",
      guide: "live",
      search: "search",
      aura: "aura",
      "my aura": "my-aura",
      "your aura": "my-aura",
      "my achievements": "my-aura",
      "my level": "my-aura",
      "my list": "my-list",
      list: "my-list",
      watchlist: "my-list",
      "my watchlist": "my-list",
      favorites: "my-list",
      favourites: "my-list",
      saved: "my-list",
      kids: "kids",
      children: "kids",
      "kids mode": "kids",
      profiles: "profiles",
      profile: "profiles",
      "switch profile": "profiles",
      "switch profiles": "profiles",
      "change profile": "profiles",
      account: "account",
      "my account": "account",
      settings: "account",
      games: "games",
      game: "games",
      "aura flow": "aura-flow",
      "watch party": "party",
      party: "party",
      gestures: "gestures",
      sandbox: "gestures",
      "gesture playground": "gestures",
    },
    verbOnly: ["gestures", "start"],
  },
};

function parseNavigation(text: string, locale: Locale): VoiceCommand | null {
  const grammar = NAV[locale];
  const verb = grammar.verbs.exec(text);
  let rest = verb ? text.slice(verb[0].length) : text;
  for (const tail of grammar.tails) {
    if (rest.endsWith(` ${tail}`)) rest = rest.slice(0, -tail.length - 1);
  }
  // En cada paso se prueba antes de sacar otra palabra: "mi lista" es un alias entero.
  for (let guard = 0; guard < 4; guard++) {
    const section = grammar.aliases[rest];
    if (section && (verb || !grammar.verbOnly.includes(rest))) return { type: "navigate", section };
    const link = grammar.links.find((word) => rest.startsWith(`${word} `));
    if (!link) return null;
    rest = rest.slice(link.length + 1);
  }
  return null;
}

/* ── Saltos en el player ────────────────────────────────────────────────────────────── */

interface SeekGrammar {
  /** Verbos que solos ya son un salto ("adelantar", "rewind"). */
  forward: readonly string[];
  back: readonly string[];
  /** Palabras que dan la dirección pero necesitan una duración ("10 segundos atrás"). */
  forwardHint: readonly string[];
  backHint: readonly string[];
  /** Relleno permitido alrededor ("un poco", "el video"). */
  filler: readonly string[];
}

const SEEK: Readonly<Record<Locale, SeekGrammar>> = {
  es: {
    forward: [
      "adelantar",
      "adelanta",
      "adelantame",
      "adelantalo",
      "avanzar",
      "avanza",
      "saltar",
      "salta",
      "saltear",
      "saltea",
    ],
    back: ["retroceder", "retrocede", "retrocedeme", "atrasar", "atrasa", "rebobinar", "rebobina"],
    forwardHint: ["adelante", "despues"],
    backHint: ["atras", "volver", "volve", "vuelve", "antes"],
    filler: [
      "un",
      "una",
      "poco",
      "poquito",
      "mas",
      "el",
      "la",
      "lo",
      "video",
      "pelicula",
      "peli",
      "para",
      "hacia",
      "ir",
      "anda",
      "de",
    ],
  },
  en: {
    forward: ["forward", "forwards", "skip", "fast"],
    back: ["rewind"],
    forwardHint: ["ahead", "later"],
    backHint: ["back", "backward", "backwards", "ago"],
    filler: [
      "go",
      "jump",
      "move",
      "a",
      "bit",
      "little",
      "the",
      "video",
      "movie",
      "by",
      "it",
      "for",
    ],
  },
};

function parseSeek(tokens: readonly string[], locale: Locale): VoiceCommand | null {
  const grammar = SEEK[locale];
  const known = (token: string) =>
    grammar.forward.includes(token) ||
    grammar.back.includes(token) ||
    grammar.forwardHint.includes(token) ||
    grammar.backHint.includes(token) ||
    grammar.filler.includes(token) ||
    isNumberToken(token, locale);
  // Cualquier otra palabra y ya no es un salto ("saltar la intro", "volver al futuro").
  if (tokens.length === 0 || !tokens.every(known)) return null;

  const duration = parseDuration(tokens, locale);
  const verb = tokens.some(
    (token) => grammar.forward.includes(token) || grammar.back.includes(token),
  );
  if (!verb && duration === null) return null;
  const back = tokens.some(
    (token) => grammar.back.includes(token) || grammar.backHint.includes(token),
  );
  const forward = tokens.some(
    (token) => grammar.forward.includes(token) || grammar.forwardHint.includes(token),
  );
  if (!back && !forward) return null;
  const seconds = duration ?? DEFAULT_SEEK_SECONDS;
  if (seconds <= 0) return null;
  // "Skip back", "adelantar… no, atrás": si aparece "atrás", gana.
  return { type: "seek", seconds: back ? -seconds : seconds };
}

/* ── Búsqueda y títulos ─────────────────────────────────────────────────────────────── */

interface QueryGrammar {
  search: RegExp;
  open: RegExp;
  play: RegExp;
}

const QUERY: Readonly<Record<Locale, QueryGrammar>> = {
  es: {
    search:
      /^(?:(?:ir a|anda a|vamos a|quiero) )?(?:buscar|busca|buscame|buscanos|busco|busqueda de|encontrar|encontra|encuentra|encontrame) (.+)$/,
    open: /^(?:(?:abrir|abri|abre|ir a|anda a|ver|mostrar|mostrame|mostra|muestra|muestrame) (?:la )?ficha de|abrir|abri|abre|abrime|ver|mostrar|mostrame|mostra|muestra|muestrame|ficha de) (.+)$/,
    play: /^(?:quiero (?:ver|mirar)|dale play a|reproducir|reproduci|reproduce|reproducime|poner|pone|ponele|poneme|ponme|pon|mirar|mira|miremos|veamos|play) (.+)$/,
  },
  en: {
    search: /^(?:search for|search up|search|find me|find|look for|look up) (.+)$/,
    open: /^(?:open|show me|show|pull up|bring up|details (?:for|of|on)|info (?:on|about)) (.+)$/,
    play: /^(?:start playing|start watching|let s watch|play|watch|put on|start) (.+)$/,
  },
};

/* ── Interpretación ─────────────────────────────────────────────────────────────────── */

interface Utterance {
  /** Palabras normalizadas. */
  tokens: string[];
  /** De qué trozo del texto original salió cada palabra. */
  chunkOf: number[];
  /** El texto original, cortado por espacios (con tildes y mayúsculas). */
  chunks: string[];
}

function tokenize(transcript: string): Utterance {
  const chunks = transcript.split(/\s+/).filter(Boolean);
  const tokens: string[] = [];
  const chunkOf: number[] = [];
  chunks.forEach((chunk, index) => {
    for (const token of normalize(chunk).split(" ")) {
      if (!token) continue;
      tokens.push(token);
      chunkOf.push(index);
    }
  });
  return { tokens, chunkOf, chunks };
}

/** Cuántas palabras ocupa la palabra de activación al principio (0 si no está). */
function wakeLength(tokens: readonly string[]): number {
  const lead = WAKE_LEADS.includes(tokens[0] ?? "") ? 1 : 0;
  if (!WAKE_WORDS.includes(tokens[lead] ?? "")) return 0;
  // "Aura Flow" es el juego, no un llamado.
  if (tokens[lead + 1] === "flow") return 0;
  return lead + 1;
}

/** ¿La frase empieza con la palabra de activación ("aura", "hey aura")? */
export function hasWakeWord(transcript: string): boolean {
  return wakeLength(tokenize(transcript).tokens) > 0;
}

/** Saca las muletillas de las puntas; nunca deja la frase vacía. */
function trimFillers(tokens: readonly string[], locale: Locale): [start: number, end: number] {
  let start = 0;
  let end = tokens.length;
  for (let changed = true; changed;) {
    changed = false;
    const text = tokens.slice(start, end).join(" ");
    for (const filler of LEAD_FILLERS[locale]) {
      if (text.startsWith(`${filler} `)) {
        start += filler.split(" ").length;
        changed = true;
        break;
      }
    }
    if (changed) continue;
    for (const filler of TAIL_FILLERS[locale]) {
      if (text.endsWith(` ${filler}`)) {
        end -= filler.split(" ").length;
        changed = true;
        break;
      }
    }
  }
  return [start, end];
}

/** El texto original (con tildes y mayúsculas) de las últimas palabras de la frase. */
function original(utterance: Utterance, from: number, to: number, locale: Locale): string {
  let start = from;
  while (start < to - 1 && QUERY_LEADS[locale].includes(utterance.tokens[start]!)) start++;
  const first = utterance.chunkOf[start];
  const last = utterance.chunkOf[to - 1];
  if (first === undefined || last === undefined) return "";
  return utterance.chunks
    .slice(first, last + 1)
    .join(" ")
    .replace(/^[^\p{Letter}\p{Number}]+|[^\p{Letter}\p{Number}]+$/gu, "");
}

function parseWith(
  utterance: Utterance,
  begin: number,
  locale: Locale,
): { command: VoiceCommand | null; text: string } {
  const [startOffset, endOffset] = trimFillers(utterance.tokens.slice(begin), locale);
  const start = begin + startOffset;
  const end = begin + endOffset;
  const tokens = utterance.tokens.slice(start, end);
  const text = tokens.join(" ");
  if (!text) return { command: null, text };

  /** Lo que sigue al verbo, con el texto original: `rest` son sus palabras normalizadas. */
  const tail = (rest: string) => original(utterance, end - rest.split(" ").length, end, locale);
  const grammar = QUERY[locale];

  // Primero la búsqueda: lo que se busca puede contener cualquier otra orden.
  const search = grammar.search.exec(text);
  if (search) {
    const query = tail(search[1]!);
    if (query) return { command: { type: "search", query }, text };
  }
  for (const [pattern, command] of RULES[locale]) {
    if (pattern.test(text)) return { command, text };
  }
  const direction = DIRECTIONS[FOCUS[locale].exec(text)?.[1] ?? ""];
  if (direction) return { command: focus(direction), text };
  const navigation = parseNavigation(text, locale);
  if (navigation) return { command: navigation, text };
  const seek = parseSeek(tokens, locale);
  if (seek) return { command: seek, text };
  const play = grammar.play.exec(text);
  if (play) {
    const query = tail(play[1]!);
    if (query) return { command: { type: "play-title", query }, text };
  }
  const open = grammar.open.exec(text);
  if (open) {
    const query = tail(open[1]!);
    if (query) return { command: { type: "open", query }, text };
  }
  return { command: null, text };
}

/**
 * Interpreta lo que se dijo. Prueba primero en el idioma de la app y después en el otro:
 * con la app en español igual se entiende "play" o "home".
 */
export function interpretVoice(transcript: string, locale: Locale): VoiceInterpretation {
  const utterance = tokenize(transcript);
  const wake = wakeLength(utterance.tokens);
  // "Aura" sola no es una orden: avisa que viene una.
  if (wake > 0 && wake === utterance.tokens.length) {
    return { command: null, hasWakeWord: true, text: "" };
  }
  const first = parseWith(utterance, wake, locale);
  if (first.command) return { ...first, hasWakeWord: wake > 0 };
  const other = parseWith(utterance, wake, locale === "es" ? "en" : "es");
  if (other.command) return { ...other, hasWakeWord: wake > 0 };
  return { command: null, hasWakeWord: wake > 0, text: first.text };
}

/** La orden de una frase, o `null` si no es ninguna. */
export function parseVoiceCommand(transcript: string, locale: Locale): VoiceCommand | null {
  return interpretVoice(transcript, locale).command;
}
