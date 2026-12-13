import { defineCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/locales";
import type {
  VoiceCommand,
  VoiceDirection,
  VoicePlayerAction,
  VoiceScroll,
  VoiceSection,
} from "@/lib/voice";

import type { SpeechErrorReason } from "./speech";
import type { VoiceOutcome } from "./voice-actions";

const ARROW: Readonly<Record<VoiceDirection, string>> = {
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
};

interface HelpGroup {
  title: string;
  /** Qué hace y cómo decirlo (un par de ejemplos). */
  items: readonly { action: string; say: string }[];
}

/** Textos del control por voz: el botón, el HUD, la ayuda y cómo se nombra cada comando. */
export const voiceCopy = defineCopy({
  es: {
    on: "Voz",
    off: "Apagar voz",
    toggleLabel: "Comandos de voz",
    hud: "Comandos de voz",
    starting: "Prendiendo el micrófono…",
    listening: "Te escucho",
    hint: "Probá «ir a en vivo», «buscá comedias» o «ayuda».",
    wakeHint: "Hay un video sonando: decí «Aura» antes, por ejemplo «Aura, pausá».",
    wakeAlways: "Decí «Aura» antes de cada orden, por ejemplo «Aura, inicio».",
    armed: "Te escucho, decí la orden",
    needWake: "Decí «Aura» antes de la orden",
    missed: (text: string) => `No entendí «${text}»`,
    missedHint: "Decí «ayuda» para ver qué podés pedir.",
    help: "Qué puedo decir",
    stop: "Dejar de escuchar",
    shortcut: "Tecla V",
    outcome: {
      "no-player": "No hay un video en pantalla",
      "no-focus": "No hay nada elegido: decí «abajo» o «derecha» primero",
      "no-gestures": "Los gestos no están en esta pantalla",
      unavailable: "Eso no se puede acá",
    } satisfies Record<Exclude<VoiceOutcome, "done">, string>,
    errors: {
      "not-allowed": {
        title: "Sin permiso para el micrófono",
        text: "Habilitá el micrófono para este sitio en el navegador y probá de nuevo.",
      },
      "audio-capture": {
        title: "No hay un micrófono disponible",
        text: "Conectá uno o probá desde otro dispositivo.",
      },
      network: {
        title: "El reconocimiento de voz no responde",
        text: "Usa el servicio de voz del navegador y necesita conexión. Probá de nuevo en un rato.",
      },
      unknown: {
        title: "No se pudo prender la voz",
        text: "Probá de nuevo en un rato o desde otro navegador.",
      },
    } satisfies Record<Exclude<SpeechErrorReason, "no-speech">, { title: string; text: string }>,
    sections: {
      home: "Inicio",
      live: "En vivo",
      search: "Buscar",
      aura: "Aura",
      "my-aura": "Tu Aura",
      "my-list": "Mi Lista",
      kids: "Kids",
      profiles: "Perfiles",
      account: "Cuenta",
      games: "Juegos",
      "aura-flow": "Aura Flow",
      party: "Watch Party",
      gestures: "Jugá con las manos",
    } satisfies Record<VoiceSection, string>,
    goTo: (section: string) => `Ir a ${section}`,
    search: (query: string) => `Buscar «${query}»`,
    open: (query: string) => `Abrir «${query}»`,
    playTitle: (query: string) => `Reproducir «${query}»`,
    back: "Volver",
    scroll: {
      up: "Subir",
      down: "Bajar",
      top: "Al principio",
      bottom: "Al final",
    } satisfies Record<VoiceScroll, string>,
    move: "Mover",
    select: "Seleccionar",
    player: {
      play: "Reproducir",
      pause: "Pausar",
      mute: "Silenciar",
      unmute: "Activar sonido",
      "volume-up": "Subir volumen",
      "volume-down": "Bajar volumen",
      "fullscreen-on": "Pantalla completa",
      "fullscreen-off": "Salir de pantalla completa",
      "next-episode": "Siguiente episodio",
      captions: "Subtítulos",
      "channel-up": "Canal siguiente",
      "channel-down": "Canal anterior",
    } satisfies Record<VoicePlayerAction, string>,
    forward: (amount: string) => `Adelantar ${amount}`,
    rewind: (amount: string) => `Retroceder ${amount}`,
    gesturesOn: "Prender gestos",
    gesturesOff: "Apagar gestos",
    helpCommand: "Ayuda",
    helpTitle: "Qué podés decir",
    helpIntro:
      "Hablá normal, como te salga: «andá a en vivo», «ir a en vivo» o solo «en vivo» valen igual.",
    wakeLabel: "Decir «Aura» antes de la orden",
    wakeDescription:
      "Con un video sonando, la app solo hace caso si la frase empieza con «Aura» (así el audio del programa no dispara comandos).",
    wakeModes: { playing: "Con un video", always: "Siempre", never: "Nunca" },
    privacy:
      "El reconocimiento lo hace el navegador y puede mandar el audio a su servicio de voz. Aura no guarda ni envía lo que decís.",
    groups: [
      {
        title: "Ir a una pantalla",
        items: [
          { action: "Secciones", say: "«andá a inicio», «en vivo», «mi lista», «aura», «kids»" },
          { action: "Más pantallas", say: "«perfiles», «cuenta», «juegos», «watch party»" },
          { action: "Volver", say: "«volver», «atrás», «cerrar»" },
        ],
      },
      {
        title: "Buscar y abrir",
        items: [
          { action: "Buscar", say: "«buscá comedias», «buscar Ricardo Darín»" },
          { action: "Abrir una ficha", say: "«abrí» y el nombre del título" },
          { action: "Reproducir un título", say: "«poné» o «reproducir» y el nombre" },
        ],
      },
      {
        title: "Moverse por la pantalla",
        items: [
          { action: "Mover el foco", say: "«arriba», «abajo», «izquierda», «derecha»" },
          { action: "Elegir", say: "«seleccionar», «ok», «abrir»" },
          { action: "Desplazar", say: "«bajá», «subí», «al principio», «al final»" },
        ],
      },
      {
        title: "En el player",
        items: [
          { action: "Reproducir y pausar", say: "«play», «pausá», «seguí»" },
          { action: "Saltar", say: "«adelantá 30 segundos», «volvé un minuto»" },
          { action: "Sonido", say: "«silencio», «activar sonido», «subí el volumen»" },
          { action: "Pantalla", say: "«pantalla completa», «salir de pantalla completa»" },
          { action: "Más", say: "«siguiente episodio», «subtítulos», «canal siguiente»" },
        ],
      },
      {
        title: "La app",
        items: [
          { action: "Gestos", say: "«activar gestos», «apagar gestos»" },
          { action: "Esta ayuda", say: "«ayuda», «qué puedo decir»" },
          { action: "Apagar la voz", say: "«dejá de escuchar»" },
        ],
      },
    ] as readonly HelpGroup[],
  },
  en: {
    on: "Voice",
    off: "Turn off voice",
    toggleLabel: "Voice commands",
    hud: "Voice commands",
    starting: "Turning on the microphone…",
    listening: "Listening",
    hint: "Try “go to live”, “search for comedies” or “help”.",
    wakeHint: "A video is playing: say “Aura” first, like “Aura, pause”.",
    wakeAlways: "Say “Aura” before each command, like “Aura, home”.",
    armed: "Listening, say the command",
    needWake: "Say “Aura” before the command",
    missed: (text: string) => `I didn't get “${text}”`,
    missedHint: "Say “help” to see what you can ask for.",
    help: "What can I say",
    stop: "Stop listening",
    shortcut: "V key",
    outcome: {
      "no-player": "There's no video on screen",
      "no-focus": "Nothing is selected: say “down” or “right” first",
      "no-gestures": "Gestures aren't on this screen",
      unavailable: "That can't be done here",
    },
    errors: {
      "not-allowed": {
        title: "No microphone permission",
        text: "Allow the microphone for this site in your browser and try again.",
      },
      "audio-capture": {
        title: "No microphone available",
        text: "Plug one in or try from another device.",
      },
      network: {
        title: "Speech recognition isn't responding",
        text: "It uses the browser's speech service and needs a connection. Try again in a while.",
      },
      unknown: {
        title: "Couldn't turn on voice",
        text: "Try again in a while or from another browser.",
      },
    },
    sections: {
      home: "Home",
      live: "Live",
      search: "Search",
      aura: "Aura",
      "my-aura": "Your Aura",
      "my-list": "My List",
      kids: "Kids",
      profiles: "Profiles",
      account: "Account",
      games: "Games",
      "aura-flow": "Aura Flow",
      party: "Watch Party",
      gestures: "Play with your hands",
    },
    goTo: (section: string) => `Go to ${section}`,
    search: (query: string) => `Search “${query}”`,
    open: (query: string) => `Open “${query}”`,
    playTitle: (query: string) => `Play “${query}”`,
    back: "Back",
    scroll: { up: "Scroll up", down: "Scroll down", top: "To the top", bottom: "To the bottom" },
    move: "Move",
    select: "Select",
    player: {
      play: "Play",
      pause: "Pause",
      mute: "Mute",
      unmute: "Unmute",
      "volume-up": "Volume up",
      "volume-down": "Volume down",
      "fullscreen-on": "Full screen",
      "fullscreen-off": "Exit full screen",
      "next-episode": "Next episode",
      captions: "Subtitles",
      "channel-up": "Next channel",
      "channel-down": "Previous channel",
    },
    forward: (amount: string) => `Forward ${amount}`,
    rewind: (amount: string) => `Rewind ${amount}`,
    gesturesOn: "Turn on gestures",
    gesturesOff: "Turn off gestures",
    helpCommand: "Help",
    helpTitle: "What you can say",
    helpIntro: "Speak naturally: “go to live”, “open live” or just “live” all work.",
    wakeLabel: "Say “Aura” before the command",
    wakeDescription:
      "While a video is playing, the app only obeys phrases that start with “Aura” (so the programme's own audio can't trigger commands).",
    wakeModes: { playing: "With a video", always: "Always", never: "Never" },
    privacy:
      "Recognition is done by the browser, which may send audio to its speech service. Aura doesn't store or send what you say.",
    groups: [
      {
        title: "Go to a screen",
        items: [
          { action: "Sections", say: "“go to home”, “live”, “my list”, “aura”, “kids”" },
          { action: "More screens", say: "“profiles”, “account”, “games”, “watch party”" },
          { action: "Back", say: "“back”, “go back”, “close”" },
        ],
      },
      {
        title: "Search and open",
        items: [
          { action: "Search", say: "“search for comedies”, “find Ricardo Darín”" },
          { action: "Open a title's page", say: "“open” and the title's name" },
          { action: "Play a title", say: "“play” or “watch” and the name" },
        ],
      },
      {
        title: "Move around the screen",
        items: [
          { action: "Move focus", say: "“up”, “down”, “left”, “right”" },
          { action: "Choose", say: "“select”, “ok”, “open”" },
          { action: "Scroll", say: "“scroll down”, “scroll up”, “top”, “bottom”" },
        ],
      },
      {
        title: "In the player",
        items: [
          { action: "Play and pause", say: "“play”, “pause”, “resume”" },
          { action: "Skip", say: "“forward 30 seconds”, “go back a minute”" },
          { action: "Sound", say: "“mute”, “unmute”, “volume up”" },
          { action: "Screen", say: "“full screen”, “exit full screen”" },
          { action: "More", say: "“next episode”, “subtitles”, “next channel”" },
        ],
      },
      {
        title: "The app",
        items: [
          { action: "Gestures", say: "“turn on gestures”, “turn off gestures”" },
          { action: "This help", say: "“help”, “what can I say”" },
          { action: "Turn off voice", say: "“stop listening”" },
        ],
      },
    ],
  },
});

/** "30 s", "1 min", "1 min 30 s". */
export function formatSeconds(seconds: number): string {
  const total = Math.abs(Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes === 0) return `${rest} s`;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

/** Cómo se le cuenta a la persona el comando que se entendió. */
export function describeCommand(command: VoiceCommand, locale: Locale): string {
  const t = voiceCopy[locale];
  switch (command.type) {
    case "navigate":
      return t.goTo(t.sections[command.section]);
    case "search":
      return t.search(command.query);
    case "open":
      return t.open(command.query);
    case "play-title":
      return t.playTitle(command.query);
    case "back":
      return t.back;
    case "scroll":
      return t.scroll[command.direction];
    case "focus":
      return `${ARROW[command.direction]} ${t.move}`;
    case "select":
      return t.select;
    case "player":
      return t.player[command.action];
    case "seek":
      return (command.seconds < 0 ? t.rewind : t.forward)(formatSeconds(command.seconds));
    case "gestures":
      return command.on ? t.gesturesOn : t.gesturesOff;
    case "help":
      return t.helpCommand;
    case "stop-listening":
      return t.stop;
  }
}
