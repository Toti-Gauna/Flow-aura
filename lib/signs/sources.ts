/**
 * Fuentes de texto para el intérprete. Todas entregan lo mismo: segmentos de texto con (o
 * sin) tiempo, más su estado. Así el intérprete no sabe si el texto sale de los subtítulos,
 * del micrófono o de un modelo que transcribe el audio en el dispositivo.
 *
 * Las implementaciones que tocan el navegador viven en `components/signs/sources`.
 */
export type SignSourceKind =
  /** El subtítulo activo del video. */
  | "subtitles"
  /** Voz por el micrófono (Web Speech API del navegador). */
  | "microphone"
  /** Experimental: un modelo transcribe el audio del video en el dispositivo. */
  | "model";

export interface SignTextSegment {
  readonly text: string;
  /** `false`: resultado parcial que todavía puede cambiar. */
  readonly final: boolean;
  /**
   * Tiempo del medio (segundos del video) en el que vale el segmento. Solo las fuentes con
   * tiempo (subtítulos) lo traen: el intérprete se sincroniza con la reproducción. Sin
   * tiempo, el texto se seña apenas llega.
   */
  readonly start?: number;
  readonly end?: number;
}

export type SignSourceState =
  | "idle"
  /** Pidiendo permiso o abriendo el micrófono. */
  | "starting"
  /** Bajando o preparando el modelo. */
  | "loading"
  | "listening"
  | "error";

export type SignSourceError =
  /** El navegador no tiene lo necesario. */
  | "unsupported"
  /** Sin permiso para el micrófono. */
  | "not-allowed"
  /** No hay micrófono o no se pudo abrir. */
  | "no-microphone"
  /** Sin conexión con el servicio de voz o con la descarga del modelo. */
  | "network"
  /** El audio del video es de otro sitio sin permiso de lectura (CORS): no se puede captar. */
  | "cross-origin"
  /** El modelo no se pudo cargar. */
  | "model-failed"
  | "unknown";

export interface SignSourceStatus {
  readonly state: SignSourceState;
  readonly error?: SignSourceError;
  /** Avance de la descarga del modelo, de 0 a 1. */
  readonly progress?: number;
}

export interface SignSourceListener {
  /** `null`: no hay texto en este momento (terminó el subtítulo). */
  onSegment(segment: SignTextSegment | null): void;
  onStatus(status: SignSourceStatus): void;
}

export interface SignTextSource {
  readonly kind: SignSourceKind;
  start(listener: SignSourceListener): void;
  stop(): void;
}

/**
 * Orden de preferencia en el player: los subtítulos si existen; si no, lo que haya pedido la
 * persona entre las fuentes de audio disponibles; si no pidió nada, ninguna (se ofrecen).
 */
export function chooseSource(input: {
  hasSubtitles: boolean;
  wanted: SignSourceKind | null;
  microphone: boolean;
  model: boolean;
}): SignSourceKind | null {
  if (input.hasSubtitles && input.wanted !== "microphone" && input.wanted !== "model") {
    return "subtitles";
  }
  if (input.wanted === "model" && input.model) return "model";
  if (input.wanted === "microphone" && input.microphone) return "microphone";
  if (input.wanted === "model" && input.microphone) return "microphone";
  return input.hasSubtitles ? "subtitles" : null;
}
