import { languageName } from "@/lib/content/languages";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

/** Pista elegible en los paneles del player (audio, subtítulos o calidad). */
export interface StreamTrack {
  id: string;
  label: string;
  active: boolean;
}

export interface StreamTracks {
  audio: StreamTrack[];
  text: StreamTrack[];
  /** Calidades de video, de mayor a menor. */
  quality: StreamTrack[];
  /** Calidad automática (ABR) activa. */
  autoQuality: boolean;
}

export interface StreamHandle {
  tracks(): StreamTracks;
  selectAudio(id: string): void;
  /** `null` apaga los subtítulos. */
  selectText(id: string | null): void;
  /** `"auto"` vuelve a la calidad automática. */
  selectQuality(id: string): void;
  destroy(): Promise<void>;
}

export interface AttachOptions {
  /** Segundo en el que arranca (reanudar o entrar a una emisión en vivo). */
  startTime?: number;
  /** Contenedor donde Shaka dibuja los subtítulos (con estilo propio en vez del nativo). */
  textContainer?: HTMLElement | null;
  /** Cambiaron las pistas o la elegida. */
  onTracksChange?: () => void;
  /** Error irrecuperable del stream. */
  onError?: (error: unknown) => void;
  /** Segundos de buffer por delante (las previews piden menos). */
  bufferingGoal?: number;
  /** Idioma de los nombres de las pistas. */
  locale?: Locale;
}

const FALLBACK = {
  es: { audio: "Original", text: "Subtítulos" },
  en: { audio: "Original", text: "Subtitles" },
} as const;

const EMPTY_TRACKS: StreamTracks = { audio: [], text: [], quality: [], autoQuality: true };

export const isAdaptive = (src: string) => /\.(m3u8|mpd)(\?|$)/i.test(src);

const nativeHls = (video: HTMLVideoElement) =>
  video.canPlayType("application/vnd.apple.mpegurl") !== "";

/** Media Source Extensions (o la variante "managed" de iOS 17+): lo que Shaka necesita. */
const hasMediaSource = () =>
  typeof window !== "undefined" && ("MediaSource" in window || "ManagedMediaSource" in window);

function trackLabel(
  language: string,
  label: string | null,
  fallback: string,
  locale: Locale,
): string {
  if (label && !/^(und|unknown)$/i.test(label)) return label;
  if (!language || language === "und") return fallback;
  return languageName(language, locale);
}

/** Sin repetidos: varias pistas del mismo idioma (bitrates) se muestran una vez. */
function uniqueBy<T extends { active: boolean }>(items: readonly T[], key: (item: T) => string) {
  const seen = new Map<string, T>();
  for (const item of items) {
    const prev = seen.get(key(item));
    if (!prev || (!prev.active && item.active)) seen.set(key(item), item);
  }
  return [...seen.values()];
}

function heightLabel(height: number): string {
  if (height >= 2000) return "4K";
  if (height >= 1000) return "1080p HD";
  if (height >= 700) return "720p HD";
  return `${height}p`;
}

/**
 * Conecta un stream a un `<video>`: MP4/WebM van directo; HLS y DASH cargan Shaka Player
 * bajo demanda, en un chunk aparte, siempre que haya Media Source (así hay pistas de audio,
 * subtítulos y calidad para los paneles). Sin Media Source (iPhone viejo), el HLS va al
 * reproductor nativo.
 */
export async function attachStream(
  video: HTMLVideoElement,
  src: string,
  options: AttachOptions = {},
): Promise<StreamHandle> {
  const {
    startTime = 0,
    textContainer,
    onTracksChange,
    onError,
    bufferingGoal = 30,
    locale = DEFAULT_LOCALE,
  } = options;
  const fallback = FALLBACK[locale];

  if (!isAdaptive(src) || (src.includes(".m3u8") && nativeHls(video) && !hasMediaSource())) {
    return attachNative(video, src, startTime, locale, onTracksChange);
  }

  const { default: shaka } = await import("shaka-player");
  shaka.polyfill.installAll();
  if (!shaka.Player.isBrowserSupported()) {
    throw new Error("Este navegador no reproduce HLS ni DASH");
  }
  const player = new shaka.Player();
  player.configure({
    streaming: { bufferingGoal, rebufferingGoal: 2 },
    abr: { defaultBandwidthEstimate: 2_000_000 },
    preferredText: [{ language: "es" }],
    preferredAudio: [{ language: "es" }],
  });
  if (textContainer) player.setVideoContainer(textContainer);
  for (const type of ["trackschanged", "variantchanged", "textchanged", "adaptation"]) {
    player.addEventListener(type, () => onTracksChange?.());
  }
  player.addEventListener("error", (event: Event) => {
    onError?.("detail" in event ? event.detail : event);
  });
  await player.attach(video);
  await player.load(src, startTime > 0 ? startTime : null);
  // Los subtítulos arrancan apagados; el panel los prende.
  player.selectTextTrack(null);
  onTracksChange?.();

  return {
    tracks: () => {
      const audio = uniqueBy(player.getAudioTracks(), (t) => `${t.language}:${t.label ?? ""}`);
      const text = player.getTextTracks().filter((t) => !t.forced);
      const video = uniqueBy(
        player.getVideoTracks().filter((t) => t.height),
        (t) => String(t.height),
      ).sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
      return {
        audio: audio.map((t) => ({
          id: `${t.language}:${t.label ?? ""}`,
          label: trackLabel(t.language, t.label, fallback.audio, locale),
          active: t.active,
        })),
        text: text.map((t) => ({
          id: String(t.id),
          label: trackLabel(t.language, t.label, fallback.text, locale),
          active: t.active,
        })),
        quality: video.map((t) => ({
          id: String(t.height),
          label: heightLabel(t.height ?? 0),
          active: t.active,
        })),
        autoQuality: player.getConfiguration().abr.enabled,
      };
    },
    selectAudio: (id) => {
      const track = player.getAudioTracks().find((t) => `${t.language}:${t.label ?? ""}` === id);
      if (track) player.selectAudioTrack(track);
    },
    selectText: (id) => {
      const track = id === null ? null : player.getTextTracks().find((t) => String(t.id) === id);
      player.selectTextTrack(track ?? null);
      onTracksChange?.();
    },
    selectQuality: (id) => {
      if (id === "auto") {
        player.configure({ abr: { enabled: true } });
      } else {
        const track = player.getVideoTracks().find((t) => String(t.height) === id);
        if (!track) return;
        player.configure({ abr: { enabled: false } });
        player.selectVideoTrack(track, true);
      }
      onTracksChange?.();
    },
    destroy: async () => {
      await player.destroy();
    },
  };
}

/** `<video>` sin Shaka: las pistas de subtítulos y audio son las que informe el navegador. */
function attachNative(
  video: HTMLVideoElement,
  src: string,
  startTime: number,
  locale: Locale,
  onTracksChange?: () => void,
): StreamHandle {
  const seek = () => {
    if (startTime > 0) video.currentTime = startTime;
  };
  video.addEventListener("loadedmetadata", seek, { once: true });
  const notify = () => onTracksChange?.();
  video.textTracks.addEventListener("addtrack", notify);
  video.src = src;

  const textTracks = () =>
    Array.from(video.textTracks).filter((t) => t.kind === "subtitles" || t.kind === "captions");

  return {
    tracks: () => {
      if (!video.src) return EMPTY_TRACKS;
      return {
        audio: [],
        text: textTracks().map((t, index) => ({
          id: String(index),
          label: trackLabel(t.language, t.label, FALLBACK[locale].text, locale),
          active: t.mode === "showing",
        })),
        quality: [],
        autoQuality: true,
      };
    },
    selectAudio: () => {},
    selectText: (id) => {
      textTracks().forEach((t, index) => {
        t.mode = String(index) === id ? "showing" : "disabled";
      });
      notify();
    },
    selectQuality: () => {},
    destroy: async () => {
      video.removeEventListener("loadedmetadata", seek);
      video.textTracks.removeEventListener("addtrack", notify);
      video.removeAttribute("src");
      video.load();
    },
  };
}
