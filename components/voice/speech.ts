/**
 * Envoltorio mínimo de la Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 * para escuchar de corrido: resultados parciales y finales, reinicio solo cuando el navegador
 * corta por silencio y errores con nombre. Sin dependencias; TypeScript todavía no tipa la
 * API, así que acá está lo mínimo que se usa.
 */

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult extends ArrayLike<RecognitionAlternative> {
  isFinal: boolean;
}

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** ¿Este navegador reconoce voz? (Chrome, Edge y Safari sí; Firefox no.) */
export function speechSupported(): boolean {
  return recognitionConstructor() !== null;
}

/** Por qué dejó de escuchar. */
export type SpeechErrorReason =
  /** Sin permiso para el micrófono (o lo bloquea el sitio o el sistema). */
  | "not-allowed"
  /** No hay micrófono o no se pudo abrir. */
  | "audio-capture"
  /** El servicio de voz del navegador no responde (sin conexión). */
  | "network"
  /** No se oyó nada (no corta: sigue escuchando). */
  | "no-speech"
  | "unknown";

const ERRORS: Readonly<Record<string, SpeechErrorReason>> = {
  "not-allowed": "not-allowed",
  "service-not-allowed": "not-allowed",
  "audio-capture": "audio-capture",
  network: "network",
  "no-speech": "no-speech",
};

/** El error de la API con nombre propio; `null` para los que no cuentan (`aborted`). */
export function mapSpeechError(error: string): SpeechErrorReason | null {
  if (error === "aborted") return null;
  return ERRORS[error] ?? "unknown";
}

export type SpeechStatus = "off" | "starting" | "listening";

export interface SpeechCallbacks {
  /** Lo que se va oyendo: parcial mientras se habla, final cuando termina la frase. */
  onResult: (transcript: string, final: boolean) => void;
  onStatus: (status: SpeechStatus) => void;
  /** `fatal`: dejó de escuchar (no va a reintentar solo). */
  onError: (reason: SpeechErrorReason, fatal: boolean) => void;
}

export interface SpeechSession {
  start(): void;
  stop(): void;
  /** Cambia el idioma que se escucha (reinicia el reconocimiento si está prendido). */
  setLang(lang: string): void;
}

/** Espera antes de volver a escuchar cuando el navegador corta (crece si sigue fallando). */
const RESTART_MS = 250;
const MAX_RESTART_MS = 5000;
/** Fallas de red seguidas antes de rendirse. */
const MAX_NETWORK_ERRORS = 3;

/**
 * Una sesión de escucha continua. `start()` pide el micrófono (el navegador pregunta la
 * primera vez); mientras esté prendida, cada vez que el navegador corta el reconocimiento
 * (silencio, límite de tiempo) vuelve a empezar. Sin soporte, `start()` avisa `unknown`.
 */
export function createSpeechSession(lang: string, callbacks: SpeechCallbacks): SpeechSession {
  let recognition: Recognition | null = null;
  let wanted = false;
  let language = lang;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** Cortes seguidos sin haber oído nada: estira la espera del reinicio. */
  let failures = 0;
  let networkErrors = 0;

  const clearTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const giveUp = (reason: SpeechErrorReason) => {
    wanted = false;
    clearTimer();
    callbacks.onError(reason, true);
    callbacks.onStatus("off");
  };

  const open = () => {
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      giveUp("unknown");
      return;
    }
    const instance = new Constructor();
    instance.lang = language;
    instance.continuous = true;
    instance.interimResults = true;
    instance.maxAlternatives = 1;
    instance.onstart = () => {
      if (recognition === instance && wanted) callbacks.onStatus("listening");
    };
    instance.onresult = (event) => {
      if (recognition !== instance || !wanted) return;
      failures = 0;
      networkErrors = 0;
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        const text = result?.[0]?.transcript.trim() ?? "";
        if (!result || !text) continue;
        if (result.isFinal) callbacks.onResult(text, true);
        else interim = interim ? `${interim} ${text}` : text;
      }
      if (interim) callbacks.onResult(interim, false);
    };
    instance.onerror = (event) => {
      if (recognition !== instance) return;
      const reason = mapSpeechError(event.error);
      if (!reason || !wanted) return;
      if (reason === "not-allowed" || reason === "audio-capture") {
        giveUp(reason);
      } else if (reason === "network") {
        networkErrors++;
        if (networkErrors >= MAX_NETWORK_ERRORS) giveUp(reason);
        else callbacks.onError(reason, false);
      } else if (reason !== "no-speech") {
        callbacks.onError(reason, false);
      }
    };
    instance.onend = () => {
      if (recognition !== instance) return;
      recognition = null;
      if (!wanted) return;
      // El navegador cortó solo (silencio, límite de tiempo): se vuelve a escuchar.
      const delay = Math.min(MAX_RESTART_MS, RESTART_MS * 2 ** Math.min(failures, 5));
      failures++;
      callbacks.onStatus("starting");
      clearTimer();
      timer = setTimeout(open, delay);
    };
    recognition = instance;
    try {
      instance.start();
    } catch {
      // Ya estaba arrancando (o el navegador no deja): se reintenta como un corte más.
      recognition = null;
      failures++;
      if (failures > 6) giveUp("unknown");
      else timer = setTimeout(open, RESTART_MS * 2);
    }
  };

  const close = () => {
    clearTimer();
    const current = recognition;
    recognition = null;
    try {
      current?.abort();
    } catch {
      // Ya estaba cerrado.
    }
  };

  return {
    start() {
      if (wanted) return;
      wanted = true;
      failures = 0;
      networkErrors = 0;
      callbacks.onStatus("starting");
      open();
    },
    stop() {
      if (!wanted && !recognition) return;
      wanted = false;
      close();
      callbacks.onStatus("off");
    },
    setLang(next) {
      if (next === language) return;
      language = next;
      if (!wanted) return;
      close();
      open();
    },
  };
}

const sharedClients = new Set<SpeechCallbacks>();
let sharedSession: SpeechSession | null = null;
let sharedStatus: SpeechStatus = "off";
let sharedLang = "";

const sharedHub: SpeechCallbacks = {
  onResult: (transcript, final) => {
    for (const client of [...sharedClients]) client.onResult(transcript, final);
  },
  onStatus: (status) => {
    sharedStatus = status;
    // "off" le llega a cada uno cuando deja de escuchar (o cuando el micrófono se rinde).
    if (status !== "off") for (const client of [...sharedClients]) client.onStatus(status);
  },
  onError: (reason, fatal) => {
    const listening = [...sharedClients];
    if (fatal) sharedClients.clear();
    for (const client of listening) {
      client.onError(reason, fatal);
      if (fatal) client.onStatus("off");
    }
  },
};

/**
 * Una sesión de escucha que comparte el micrófono: el navegador solo deja un reconocimiento
 * a la vez, así que los comandos de voz y el intérprete de señas (que seña lo que se oye)
 * escuchan los dos del mismo. Tiene la forma de `createSpeechSession`; el micrófono se abre
 * con el primero que arranca y se cierra cuando el último para. Todos reciben cada
 * resultado: quien no quiera actuar sobre lo que oye otro lo decide por su cuenta (los
 * comandos piden la palabra «Aura» con un video sonando).
 */
export function createSharedSpeechSession(lang: string, callbacks: SpeechCallbacks): SpeechSession {
  let language = lang;
  const applyLang = () => {
    if (language === sharedLang) return;
    sharedLang = language;
    sharedSession?.setLang(language);
  };
  return {
    start() {
      if (sharedClients.has(callbacks)) return;
      sharedClients.add(callbacks);
      if (!sharedSession) {
        sharedLang = language;
        sharedSession = createSpeechSession(language, sharedHub);
      }
      // El último en arrancar decide el idioma (los dos usan el de la app).
      applyLang();
      // Si ya estaba escuchando para otro, este se entera del estado actual; si no, el
      // arranque le avisa a todos (y si falla, los deja en "off").
      if (sharedStatus === "off") sharedSession.start();
      else callbacks.onStatus(sharedStatus);
    },
    stop() {
      if (!sharedClients.delete(callbacks)) return;
      if (sharedClients.size === 0) sharedSession?.stop();
      callbacks.onStatus("off");
    },
    setLang(next) {
      language = next;
      if (sharedClients.has(callbacks)) applyLang();
    },
  };
}
