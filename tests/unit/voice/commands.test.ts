import { describe, expect, it } from "vitest";

import {
  DEFAULT_SEEK_SECONDS,
  hasWakeWord,
  interpretVoice,
  parseVoiceCommand,
  VOICE_SECTIONS,
  type VoiceCommand,
  type VoicePlayerAction,
  type VoiceSection,
} from "@/lib/voice";

const go = (section: VoiceSection): VoiceCommand => ({ type: "navigate", section });
const player = (action: VoicePlayerAction): VoiceCommand => ({ type: "player", action });
const seek = (seconds: number): VoiceCommand => ({ type: "seek", seconds });

describe("secciones", () => {
  it("cada sección apunta a una ruta de la app", () => {
    expect(VOICE_SECTIONS).toMatchObject({
      home: "/home",
      live: "/live",
      search: "/search",
      aura: "/aura",
      "my-aura": "/cuenta/aura",
      "my-list": "/my-list",
      kids: "/kids",
      profiles: "/perfiles",
      account: "/cuenta",
      games: "/aura",
      "aura-flow": "/games/aura-flow",
    });
  });

  it.each<[string, VoiceSection]>([
    ["ir a inicio", "home"],
    ["Andá al inicio", "home"],
    ["inicio", "home"],
    ["volver al inicio", "home"],
    ["andá a en vivo", "live"],
    ["En vivo.", "live"],
    ["poné la tele", "live"],
    ["ir a buscar", "search"],
    ["buscar", "search"],
    ["abrí el buscador", "search"],
    ["ir a aura", "aura"],
    ["mostrame mi aura", "my-aura"],
    ["ir a tu aura", "my-aura"],
    ["mi lista", "my-list"],
    ["andá a mi lista", "my-list"],
    ["abrir favoritos", "my-list"],
    ["kids", "kids"],
    ["ir a niños", "kids"],
    ["perfiles", "profiles"],
    ["cambiar de perfil", "profiles"],
    ["mi cuenta", "account"],
    ["ir a la cuenta", "account"],
    ["juegos", "games"],
    ["ir a juegos", "games"],
    ["aura flow", "aura-flow"],
    ["ir a watch party", "party"],
    ["ir a gestos", "gestures"],
  ])("es: «%s» → %s", (said, section) => {
    expect(parseVoiceCommand(said, "es")).toEqual(go(section));
  });

  it.each<[string, VoiceSection]>([
    ["go to home", "home"],
    ["home", "home"],
    ["take me to the home page", "home"],
    ["go to live", "live"],
    ["live TV", "live"],
    ["go to search", "search"],
    ["open my list", "my-list"],
    ["show me my aura", "my-aura"],
    ["go to aura", "aura"],
    ["go to kids", "kids"],
    ["switch profile", "profiles"],
    ["go to my account", "account"],
    ["open settings", "account"],
    ["games", "games"],
    ["watch party", "party"],
    ["go to gestures", "gestures"],
  ])("en: «%s» → %s", (said, section) => {
    expect(parseVoiceCommand(said, "en")).toEqual(go(section));
  });
});

describe("buscar y abrir por nombre", () => {
  it.each<[string, string]>([
    ["buscar comedias", "comedias"],
    ["Buscá películas de terror.", "películas de terror"],
    ["buscame El Eternauta", "El Eternauta"],
    ["buscá a Ricardo Darín", "Ricardo Darín"],
    ["quiero buscar algo de ciencia ficción", "algo de ciencia ficción"],
    // Lo que se busca puede contener otra orden: sigue siendo una búsqueda.
    ["buscar volver al futuro", "volver al futuro"],
    ["buscá pausa", "pausa"],
  ])("es: «%s» busca «%s» (con sus tildes y mayúsculas)", (said, query) => {
    expect(parseVoiceCommand(said, "es")).toEqual({ type: "search", query });
  });

  it.each<[string, string]>([
    ["search for Dune Part Two", "Dune Part Two"],
    ["search comedies", "comedies"],
    ["find The Bear", "The Bear"],
    ["look up Ricardo Darín", "Ricardo Darín"],
  ])("en: «%s» busca «%s»", (said, query) => {
    expect(parseVoiceCommand(said, "en")).toEqual({ type: "search", query });
  });

  it("abrir un título por su nombre", () => {
    expect(parseVoiceCommand("abrí Distrito Neón", "es")).toEqual({
      type: "open",
      query: "Distrito Neón",
    });
    expect(parseVoiceCommand("abrir la ficha de Dune", "es")).toEqual({
      type: "open",
      query: "Dune",
    });
    expect(parseVoiceCommand("open Dune", "en")).toEqual({ type: "open", query: "Dune" });
  });

  it("reproducir un título por su nombre", () => {
    expect(parseVoiceCommand("Reproducir El Eternauta", "es")).toEqual({
      type: "play-title",
      query: "El Eternauta",
    });
    expect(parseVoiceCommand("poné Los Simuladores", "es")).toEqual({
      type: "play-title",
      query: "Los Simuladores",
    });
    expect(parseVoiceCommand("quiero ver Dune", "es")).toEqual({
      type: "play-title",
      query: "Dune",
    });
    expect(parseVoiceCommand("play The Bear", "en")).toEqual({
      type: "play-title",
      query: "The Bear",
    });
    expect(parseVoiceCommand("I want to watch Dune", "en")).toEqual({
      type: "play-title",
      query: "Dune",
    });
  });

  it("una sección gana sobre un título: «abrir mi lista» navega", () => {
    expect(parseVoiceCommand("abrir mi lista", "es")).toEqual(go("my-list"));
    expect(parseVoiceCommand("open kids", "en")).toEqual(go("kids"));
  });
});

describe("volver, foco, seleccionar y desplazar", () => {
  it.each(["volver", "Volvé", "atrás", "volver atrás", "andá para atrás", "cerrar", "salir"])(
    "es: «%s» vuelve",
    (said) => {
      expect(parseVoiceCommand(said, "es")).toEqual({ type: "back" });
    },
  );

  it.each(["back", "go back", "close", "cancel", "previous page"])("en: «%s» vuelve", (said) => {
    expect(parseVoiceCommand(said, "en")).toEqual({ type: "back" });
  });

  it.each<[string, "up" | "down" | "left" | "right"]>([
    ["arriba", "up"],
    ["abajo", "down"],
    ["izquierda", "left"],
    ["a la derecha", "right"],
    ["mové a la izquierda", "left"],
    ["andá para abajo", "down"],
  ])("es: «%s» mueve el foco", (said, direction) => {
    expect(parseVoiceCommand(said, "es")).toEqual({ type: "focus", direction });
  });

  it.each<[string, "up" | "down" | "left" | "right"]>([
    ["up", "up"],
    ["down", "down"],
    ["move left", "left"],
    ["go right", "right"],
  ])("en: «%s» mueve el foco", (said, direction) => {
    expect(parseVoiceCommand(said, "en")).toEqual({ type: "focus", direction });
  });

  it.each(["seleccionar", "seleccioná", "ok", "aceptar", "abrir", "abrí", "dale", "enter"])(
    "es: «%s» selecciona",
    (said) => {
      expect(parseVoiceCommand(said, "es")).toEqual({ type: "select" });
    },
  );

  it.each(["select", "ok", "okay", "open", "open it", "this one", "click"])(
    "en: «%s» selecciona",
    (said) => {
      expect(parseVoiceCommand(said, "en")).toEqual({ type: "select" });
    },
  );

  it.each<[string, "es" | "en", "up" | "down" | "top" | "bottom"]>([
    ["bajá", "es", "down"],
    ["bajar la página", "es", "down"],
    ["scroll abajo", "es", "down"],
    ["subí", "es", "up"],
    ["más arriba", "es", "up"],
    ["al principio", "es", "top"],
    ["andá al final", "es", "bottom"],
    ["scroll down", "en", "down"],
    ["page up", "en", "up"],
    ["scroll to the top", "en", "top"],
    ["go to the bottom", "en", "bottom"],
  ])("«%s» (%s) desplaza: %s", (said, locale, direction) => {
    expect(parseVoiceCommand(said, locale)).toEqual({ type: "scroll", direction });
  });
});

describe("player", () => {
  it.each<[string, VoicePlayerAction]>([
    ["play", "play"],
    ["dale play", "play"],
    ["reproducir", "play"],
    ["reproducí el video", "play"],
    ["seguí", "play"],
    ["continuar", "play"],
    ["sacá la pausa", "play"],
    ["pausa", "pause"],
    ["Pausá.", "pause"],
    ["pausar", "pause"],
    ["poné pausa", "pause"],
    ["pará", "pause"],
    ["pará la película", "pause"],
    ["frená", "pause"],
    ["silencio", "mute"],
    ["silenciar", "mute"],
    ["mute", "mute"],
    ["sacale el sonido", "mute"],
    ["activar sonido", "unmute"],
    ["activá el sonido", "unmute"],
    ["sacá el silencio", "unmute"],
    ["subir volumen", "volume-up"],
    ["subí el volumen", "volume-up"],
    ["más fuerte", "volume-up"],
    ["bajar volumen", "volume-down"],
    ["bajale el volumen", "volume-down"],
    ["más bajo", "volume-down"],
    ["pantalla completa", "fullscreen-on"],
    ["poné pantalla completa", "fullscreen-on"],
    ["salir de pantalla completa", "fullscreen-off"],
    ["sacá la pantalla completa", "fullscreen-off"],
    ["siguiente episodio", "next-episode"],
    ["próximo capítulo", "next-episode"],
    ["siguiente", "next-episode"],
    ["subtítulos", "captions"],
    ["activar subtítulos", "captions"],
    ["canal siguiente", "channel-up"],
    ["canal anterior", "channel-down"],
  ])("es: «%s» → %s", (said, action) => {
    expect(parseVoiceCommand(said, "es")).toEqual(player(action));
  });

  it.each<[string, VoicePlayerAction]>([
    ["play", "play"],
    ["resume", "play"],
    ["play the video", "play"],
    ["pause", "pause"],
    ["Pause.", "pause"],
    ["stop", "pause"],
    ["pause the movie", "pause"],
    ["mute", "mute"],
    ["turn off the sound", "mute"],
    ["unmute", "unmute"],
    ["sound on", "unmute"],
    ["volume up", "volume-up"],
    ["louder", "volume-up"],
    ["turn up the volume", "volume-up"],
    ["volume down", "volume-down"],
    ["turn it down", "volume-down"],
    ["full screen", "fullscreen-on"],
    ["fullscreen", "fullscreen-on"],
    ["go full screen", "fullscreen-on"],
    ["exit full screen", "fullscreen-off"],
    ["exit fullscreen", "fullscreen-off"],
    ["next episode", "next-episode"],
    ["next", "next-episode"],
    ["subtitles", "captions"],
    ["turn on captions", "captions"],
    ["next channel", "channel-up"],
    ["previous channel", "channel-down"],
  ])("en: «%s» → %s", (said, action) => {
    expect(parseVoiceCommand(said, "en")).toEqual(player(action));
  });

  it.each<[string, number]>([
    ["adelantar", DEFAULT_SEEK_SECONDS],
    ["adelantá un poco", DEFAULT_SEEK_SECONDS],
    ["adelantar 30 segundos", 30],
    ["adelantá treinta segundos", 30],
    ["adelantar 2 minutos", 120],
    ["adelantá dos minutos", 120],
    ["adelantar un minuto y medio", 90],
    ["adelantá 1 minuto 30 segundos", 90],
    ["medio minuto adelante", 30],
    ["avanzar 45", 45],
    ["saltar veinticinco segundos", 25],
    ["retroceder", -DEFAULT_SEEK_SECONDS],
    ["retrocedé 10 segundos", -10],
    ["retrocedé treinta y cinco segundos", -35],
    ["volver 10 segundos", -10],
    ["volvé un minuto", -60],
    ["10 segundos atrás", -10],
    ["atrás quince segundos", -15],
    ["rebobinar 5 minutos", -300],
  ])("es: «%s» salta %i s", (said, seconds) => {
    expect(parseVoiceCommand(said, "es")).toEqual(seek(seconds));
  });

  it.each<[string, number]>([
    ["forward", DEFAULT_SEEK_SECONDS],
    ["skip", DEFAULT_SEEK_SECONDS],
    ["skip ahead 30 seconds", 30],
    ["fast forward two minutes", 120],
    ["fast forward a minute and a half", 90],
    ["forward half a minute", 30],
    ["go forward twenty five seconds", 25],
    ["one hundred twenty seconds forward", 120],
    ["rewind", -DEFAULT_SEEK_SECONDS],
    ["rewind 15 seconds", -15],
    ["go back 10 seconds", -10],
    ["back a minute", -60],
    ["10 seconds back", -10],
    ["skip back thirty seconds", -30],
    ["jump back forty five seconds", -45],
  ])("en: «%s» salta %i s", (said, seconds) => {
    expect(parseVoiceCommand(said, "en")).toEqual(seek(seconds));
  });
});

describe("gestos, ayuda y dejar de escuchar", () => {
  it.each<[string, "es" | "en", boolean]>([
    ["activar gestos", "es", true],
    ["activá los gestos", "es", true],
    ["prendé los gestos", "es", true],
    ["gestos", "es", true],
    ["desactivar gestos", "es", false],
    ["apagá los gestos", "es", false],
    ["turn on gestures", "en", true],
    ["enable gestures", "en", true],
    ["gestures on", "en", true],
    ["turn off gestures", "en", false],
    ["turn gestures off", "en", false],
  ])("«%s» (%s) → gestos %s", (said, locale, on) => {
    expect(parseVoiceCommand(said, locale)).toEqual({ type: "gestures", on });
  });

  it.each<[string, "es" | "en"]>([
    ["ayuda", "es"],
    ["¿Qué puedo decir?", "es"],
    ["qué comandos hay", "es"],
    ["help", "en"],
    ["What can I say?", "en"],
    ["show commands", "en"],
  ])("«%s» (%s) abre la ayuda", (said, locale) => {
    expect(parseVoiceCommand(said, locale)).toEqual({ type: "help" });
  });

  it.each<[string, "es" | "en"]>([
    ["dejar de escuchar", "es"],
    ["dejá de escuchar", "es"],
    ["no escuches más", "es"],
    ["apagá el micrófono", "es"],
    ["stop listening", "en"],
    ["turn off the microphone", "en"],
  ])("«%s» (%s) apaga la voz", (said, locale) => {
    expect(parseVoiceCommand(said, locale)).toEqual({ type: "stop-listening" });
  });
});

describe("palabra de activación", () => {
  it("«aura» al principio se saca y queda marcada", () => {
    expect(interpretVoice("Aura, pausá", "es")).toEqual({
      command: player("pause"),
      hasWakeWord: true,
      text: "pausa",
    });
    expect(interpretVoice("hey Aura go to live", "en")).toMatchObject({
      command: go("live"),
      hasWakeWord: true,
    });
    expect(interpretVoice("che aura, buscá comedias", "es")).toMatchObject({
      command: { type: "search", query: "comedias" },
      hasWakeWord: true,
    });
  });

  it("sin «aura» el comando vale igual, sin la marca", () => {
    expect(interpretVoice("pausá", "es")).toMatchObject({
      command: player("pause"),
      hasWakeWord: false,
    });
  });

  it("tolera cómo la escribe el reconocimiento cuando la oye mal", () => {
    expect(interpretVoice("Laura pausá", "es")).toMatchObject({
      command: player("pause"),
      hasWakeWord: true,
    });
    expect(interpretVoice("aula, volver", "es")).toMatchObject({
      command: { type: "back" },
      hasWakeWord: true,
    });
  });

  it("«aura» sola no es una orden (avisa que viene una)", () => {
    expect(interpretVoice("Aura", "es")).toEqual({ command: null, hasWakeWord: true, text: "" });
    expect(interpretVoice("hey aura", "en")).toEqual({
      command: null,
      hasWakeWord: true,
      text: "",
    });
  });

  it("la sección Aura y el juego Aura Flow no se confunden con el llamado", () => {
    expect(interpretVoice("ir a aura", "es")).toMatchObject({
      command: go("aura"),
      hasWakeWord: false,
    });
    expect(interpretVoice("aura aura", "es")).toMatchObject({
      command: go("aura"),
      hasWakeWord: true,
    });
    expect(interpretVoice("aura flow", "es")).toMatchObject({
      command: go("aura-flow"),
      hasWakeWord: false,
    });
  });

  it("hasWakeWord mira solo el principio de la frase", () => {
    expect(hasWakeWord("Aura, pausá")).toBe(true);
    expect(hasWakeWord("ok aura inicio")).toBe(true);
    expect(hasWakeWord("pausá aura")).toBe(false);
    expect(hasWakeWord("ir a aura")).toBe(false);
    expect(hasWakeWord("")).toBe(false);
  });
});

describe("normalización", () => {
  it("ignora mayúsculas, tildes, signos y espacios de más", () => {
    expect(parseVoiceCommand("  ¡¡PAUSÁ!!  ", "es")).toEqual(player("pause"));
    expect(parseVoiceCommand("Ir   a   En Vivo.", "es")).toEqual(go("live"));
    expect(parseVoiceCommand("subi el volumen", "es")).toEqual(player("volume-up"));
  });

  it("saca muletillas y cortesías de las puntas", () => {
    expect(parseVoiceCommand("por favor pausá", "es")).toEqual(player("pause"));
    expect(parseVoiceCommand("pausa, por favor", "es")).toEqual(player("pause"));
    expect(parseVoiceCommand("che, andá al inicio", "es")).toEqual(go("home"));
    expect(parseVoiceCommand("a ver, ¿podés ir a mi lista?", "es")).toEqual(go("my-list"));
    expect(parseVoiceCommand("please go to my account", "en")).toEqual(go("account"));
    expect(parseVoiceCommand("can you pause please", "en")).toEqual(player("pause"));
    expect(parseVoiceCommand("ok, volume up", "en")).toEqual(player("volume-up"));
  });

  it("una muletilla sola sigue siendo su comando", () => {
    expect(parseVoiceCommand("ok", "es")).toEqual({ type: "select" });
    expect(parseVoiceCommand("dale", "es")).toEqual({ type: "select" });
  });

  it("entiende el otro idioma como respaldo", () => {
    expect(parseVoiceCommand("search for dune", "es")).toEqual({ type: "search", query: "dune" });
    expect(parseVoiceCommand("go back", "es")).toEqual({ type: "back" });
    expect(parseVoiceCommand("pausá", "en")).toEqual(player("pause"));
    expect(parseVoiceCommand("ir a en vivo", "en")).toEqual(go("live"));
  });
});

describe("lo que no es una orden", () => {
  it.each<[string, "es" | "en"]>([
    ["", "es"],
    ["   ", "es"],
    ["…", "es"],
    ["hola qué tal", "es"],
    ["qué lindo día", "es"],
    // Palabras de órdenes dentro de una frase cualquiera: no disparan nada.
    ["volver al futuro", "es"],
    ["no sé si pausar o seguir mirando", "es"],
    ["la pantalla completa me marea a veces", "es"],
    ["saltar la intro", "es"],
    ["adelante con los faroles", "es"],
    ["treinta", "es"],
    ["ir a", "es"],
    ["ir a cualquier lado", "es"],
    ["hello there", "en"],
    ["twenty", "en"],
    ["skip intro", "en"],
    ["back to the future", "en"],
    ["I think we should stop arguing", "en"],
    ["go to nowhere", "en"],
  ])("«%s» (%s) → null", (said, locale) => {
    expect(parseVoiceCommand(said, locale)).toBeNull();
  });

  it("devuelve lo que interpretó, para mostrarlo", () => {
    expect(interpretVoice("Che, ¿qué lindo día, no?", "es")).toEqual({
      command: null,
      hasWakeWord: false,
      text: "que lindo dia no",
    });
  });
});
