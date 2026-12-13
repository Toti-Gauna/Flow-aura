import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";
import {
  audioOptions,
  audioTrackId,
  matchLanguage,
  textOptions,
  type RawAudioTrack,
  type RawTextTrack,
} from "@/lib/player/tracks";
import { cueStoreFor, tapTextDisplayer } from "@/lib/signs/cues";

/** Pista elegible en los paneles del player (audio, subtítulos o calidad). */
export interface StreamTrack {
  id: string;
  label: string;
  active: boolean;
  /** Idioma de la pista de audio o de subtítulos (BCP 47); vacío si no se conoce. */
  language?: string;
}

/** Subtítulos que no vienen en el stream: un WebVTT que el player carga aparte. */
export interface SideloadedText {
  src: string;
  /** BCP 47. */
  language: string;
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
  /** Idioma de audio preferido (BCP 47); sin preferencia, el de la app. */
  preferredAudio?: string | null;
  /** Idioma de subtítulos con el que arranca; `null`: desactivados. */
  preferredText?: string | null;
  /** Idioma original del título, para marcarlo entre los audios. */
  originalLanguage?: string | null;
  /** Subtítulos que se cargan aparte si el stream no trae ninguno. */
  fallbackText?: readonly SideloadedText[];
}

const EMPTY_TRACKS: StreamTracks = { audio: [], text: [], quality: [], autoQuality: true };

export const isAdaptive = (src: string) => /\.(m3u8|mpd)(\?|$)/i.test(src);

const nativeHls = (video: HTMLVideoElement) =>
  video.canPlayType("application/vnd.apple.mpegurl") !== "";

/** Media Source Extensions (o la variante "managed" de iOS 17+): lo que Shaka necesita. */
const hasMediaSource = () =>
  typeof window !== "undefined" && ("MediaSource" in window || "ManagedMediaSource" in window);

const absoluteUrl = (src: string) => new URL(src, window.location.href).href;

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
    preferredAudio = null,
    preferredText = null,
    originalLanguage = null,
    fallbackText = [],
  } = options;

  if (!isAdaptive(src) || (src.includes(".m3u8") && nativeHls(video) && !hasMediaSource())) {
    return attachNative(video, src, startTime, options);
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
    preferredAudio: [{ language: preferredAudio ?? locale }],
  });
  if (textContainer) player.setVideoContainer(textContainer);
  // Señas: los subtítulos se siguen dibujando igual, pero el intérprete también los lee.
  const drawText = player.getConfiguration().textDisplayFactory;
  player.configure("textDisplayFactory", (owner: Parameters<typeof drawText>[0]) =>
    tapTextDisplayer(drawText(owner), cueStoreFor(video)),
  );
  for (const type of ["trackschanged", "variantchanged", "textchanged", "adaptation"]) {
    player.addEventListener(type, () => onTracksChange?.());
  }
  player.addEventListener("error", (event: Event) => {
    onError?.("detail" in event ? event.detail : event);
  });
  await player.attach(video);
  await player.load(src, startTime > 0 ? startTime : null);

  const audioList = () =>
    audioOptions(
      player.getAudioTracks().map((t): RawAudioTrack => ({
        language: t.language,
        label: t.label,
        roles: t.roles,
        primary: t.primary,
        active: t.active,
      })),
      { locale, originalLanguage },
    );
  const sideloaded = new Set<number>();
  const textList = () =>
    textOptions(
      player.getTextTracks().map((t): RawTextTrack => ({
        id: String(t.id),
        language: t.language,
        label: t.label,
        kind: t.kind,
        roles: t.roles,
        forced: t.forced,
        sideloaded: sideloaded.has(t.id),
        active: t.active,
      })),
      locale,
    );
  const showText = (id: string | null) => {
    const track = id === null ? null : player.getTextTracks().find((t) => String(t.id) === id);
    player.selectTextTrack(track ?? null);
  };

  if (textList().length === 0) {
    for (const item of fallbackText) {
      try {
        const track = await player.addTextTrackAsync(
          absoluteUrl(item.src),
          item.language,
          "subtitle",
          "text/vtt",
        );
        sideloaded.add(track.id);
      } catch {
        // Sin ese archivo el título queda sin subtítulos en ese idioma.
      }
    }
  }
  // Arrancan en el idioma elegido la última vez; si no, apagados (el panel los prende).
  showText(matchLanguage(textList(), preferredText)?.id ?? null);
  onTracksChange?.();

  return {
    tracks: () => {
      const video = uniqueBy(
        player.getVideoTracks().filter((t) => t.height),
        (t) => String(t.height),
      ).sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
      return {
        audio: audioList(),
        text: textList(),
        quality: video.map((t) => ({
          id: String(t.height),
          label: heightLabel(t.height ?? 0),
          active: t.active,
        })),
        autoQuality: player.getConfiguration().abr.enabled,
      };
    },
    selectAudio: (id) => {
      const track = player.getAudioTracks().find((t) => audioTrackId(t) === id);
      if (track) player.selectAudioTrack(track);
      onTracksChange?.();
    },
    selectText: (id) => {
      showText(id);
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

/** Pista de audio del navegador (Safari las expone en el HLS nativo). */
interface NativeAudioTrack {
  id: string;
  kind: string;
  label: string;
  language: string;
  enabled: boolean;
}

type NativeAudioVideo = HTMLVideoElement & {
  audioTracks?: ArrayLike<NativeAudioTrack> & EventTarget;
};

/** `kind` de una pista de audio nativa → roles como los de DASH/HLS. */
const NATIVE_AUDIO_ROLES: Record<string, readonly string[]> = {
  main: ["main"],
  translation: ["dub"],
  descriptions: ["description"],
  "main-desc": ["main", "description"],
  commentary: ["commentary"],
};

/**
 * `<video>` sin Shaka: las pistas de subtítulos y audio son las que informe el navegador.
 * Si el video no trae subtítulos, los de respaldo se agregan como `<track>`.
 */
function attachNative(
  video: HTMLVideoElement,
  src: string,
  startTime: number,
  options: AttachOptions,
): StreamHandle {
  const {
    onTracksChange,
    locale = DEFAULT_LOCALE,
    preferredAudio = null,
    preferredText = null,
    originalLanguage = null,
    fallbackText = [],
  } = options;
  const notify = () => onTracksChange?.();
  const nativeAudio = (video as NativeAudioVideo).audioTracks;
  const sideloaded: HTMLTrackElement[] = [];

  const rawText = () =>
    Array.from(video.textTracks).filter((t) => t.kind === "subtitles" || t.kind === "captions");
  const textList = () =>
    textOptions(
      rawText().map((t, index): RawTextTrack => ({
        id: String(index),
        language: t.language,
        label: t.label || null,
        kind: t.kind,
        roles: [],
        sideloaded: sideloaded.some((element) => element.track === t),
        active: t.mode === "showing",
      })),
      locale,
    );
  const rawAudio = () => Array.from(nativeAudio ?? []);
  const toRawAudio = (t: NativeAudioTrack): RawAudioTrack => ({
    language: t.language,
    label: t.label || null,
    roles: NATIVE_AUDIO_ROLES[t.kind] ?? [],
    active: t.enabled,
  });
  const audioList = () => audioOptions(rawAudio().map(toRawAudio), { locale, originalLanguage });
  const showText = (id: string | null) => {
    rawText().forEach((t, index) => {
      t.mode = String(index) === id ? "showing" : "disabled";
    });
  };
  const enableAudio = (id: string) => {
    const tracks = rawAudio();
    if (!tracks.some((t) => audioTrackId(toRawAudio(t)) === id)) return;
    for (const t of tracks) t.enabled = audioTrackId(toRawAudio(t)) === id;
  };

  const onMetadata = () => {
    if (startTime > 0) video.currentTime = startTime;
    if (rawText().length === 0) {
      for (const item of fallbackText) {
        const element = document.createElement("track");
        element.kind = "subtitles";
        element.srclang = item.language;
        element.src = item.src;
        video.append(element);
        sideloaded.push(element);
      }
    }
    showText(matchLanguage(textList(), preferredText)?.id ?? null);
    const audio = matchLanguage(
      audioList().filter((option) => option.variant === "main"),
      preferredAudio,
    );
    if (audio && !audio.active) enableAudio(audio.id);
    notify();
  };
  video.addEventListener("loadedmetadata", onMetadata, { once: true });
  video.textTracks.addEventListener("addtrack", notify);
  nativeAudio?.addEventListener("change", notify);
  video.src = src;

  return {
    tracks: () => {
      if (!video.src) return EMPTY_TRACKS;
      return { audio: audioList(), text: textList(), quality: [], autoQuality: true };
    },
    selectAudio: (id) => {
      enableAudio(id);
      notify();
    },
    selectText: (id) => {
      showText(id);
      notify();
    },
    selectQuality: () => {},
    destroy: async () => {
      video.removeEventListener("loadedmetadata", onMetadata);
      video.textTracks.removeEventListener("addtrack", notify);
      nativeAudio?.removeEventListener("change", notify);
      for (const element of sideloaded) element.remove();
      video.removeAttribute("src");
      video.load();
    },
  };
}
