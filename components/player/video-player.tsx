"use client";

import {
  ArrowLeft,
  Captions,
  Check,
  ChevronDown,
  ChevronUp,
  Gauge,
  Hand,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Settings,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { PlayerSigns, useSignsToggle } from "@/components/signs/player-signs";
import { FocusableButton, FocusContext, setFocus, useFocusable } from "@/components/tv";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { auraStyle, type AuraPalette } from "@/lib/aura";
import { DEMO_SUBTITLES } from "@/lib/content/mock/streams";
import { remoteAction, useDeviceTier } from "@/lib/device";
import { isTextInput } from "@/lib/device/keys";
import { defineCopy } from "@/lib/i18n/copy";
import {
  DEFAULT_SPEED,
  formatClock,
  formatSpeed,
  shortcutAction,
  SPEEDS,
  stepSpeed,
  type PlayerAction,
} from "@/lib/player/playback";
import {
  getPlaybackPrefs,
  setPlaybackPrefs,
  setSubtitleStyle,
  SUBTITLE_BACKGROUNDS,
  SUBTITLE_SIZES,
  usePlaybackPrefs,
  useSubtitleStyle,
} from "@/lib/player/preferences";
import { matchLanguage } from "@/lib/player/tracks";
import { cn } from "@/lib/utils/cn";

import { PlayerSpinner } from "./player-spinner";
import { Scrubber, type ScrubberChapter } from "./scrubber";
import { SettingsPanel, type PanelFooter, type PanelSection } from "./settings-panel";
import { attachStream, type SideloadedText, type StreamHandle, type StreamTracks } from "./stream";
import { useMediaState } from "./use-media-state";

/** Sin actividad, los controles se ocultan a los… (ms). */
const HIDE_AFTER = 3500;
/** Si en este tiempo no llegan ni los metadatos, la señal se da por caída (ms). */
const LOAD_TIMEOUT = 20_000;
/** Salto de los botones, las flechas y el doble toque (segundos). */
const SEEK_STEP = 10;
/** El próximo episodio se ofrece en los últimos… (segundos). */
const NEXT_LEAD = 20;
/** …y arranca solo cuando faltan (segundos). */
const NEXT_AT = 5;
/** El aviso de la velocidad nueva se queda en pantalla… (ms). */
const SPEED_TOAST = 1400;

const copy = defineCopy({
  es: {
    dubbing: "Doblaje",
    originalAudio: "Audio original",
    singleAudio: "Este título tiene un solo audio.",
    subtitles: "Subtítulos",
    off: "Desactivados",
    noSubtitles: "Este título no trae subtítulos.",
    appearance: "Apariencia de los subtítulos",
    size: "Tamaño",
    sizes: { s: "Chico", m: "Mediano", l: "Grande" },
    background: "Fondo",
    backgrounds: { none: "Sin fondo", semi: "Translúcido", solid: "Sólido" },
    quality: "Calidad",
    auto: "Automática",
    speed: "Velocidad",
    speedAt: (speed: string) => `Velocidad: ${speed}`,
    normal: "Normal",
    loading: "Cargando",
    back: "Volver",
    live: "En vivo",
    channel: "Canal",
    unmute: "Activar sonido",
    mute: "Silenciar",
    resumeFrom: (clock: string) => `Seguís desde ${clock}`,
    restart: "Desde el principio",
    play: "Reproducir",
    pause: "Pausar",
    rewind: (seconds: number) => `Retroceder ${seconds} segundos`,
    forward: (seconds: number) => `Adelantar ${seconds} segundos`,
    channelDown: "Canal anterior",
    channelUp: "Canal siguiente",
    volume: "Volumen",
    nextEpisode: "Siguiente episodio",
    language: "Audio y subtítulos",
    exitPip: "Salir de imagen en imagen",
    pip: "Imagen en imagen",
    exitFullscreen: "Salir de pantalla completa",
    fullscreen: "Pantalla completa",
    ended: "Terminó",
    again: "Ver de nuevo",
    error: "No se pudo reproducir",
    errorText: "La señal no responde. Revisá la conexión y probá de nuevo.",
    retry: "Reintentar",
    upNext: "Próximo episodio",
    watchNow: "Ver ahora",
    nextIn: (seconds: number) => `Siguiente en ${seconds}`,
    hide: "Ocultar",
  },
  en: {
    dubbing: "Dubbing",
    originalAudio: "Original audio",
    singleAudio: "This title has a single audio track.",
    subtitles: "Subtitles",
    off: "Off",
    noSubtitles: "This title has no subtitles.",
    appearance: "Subtitle appearance",
    size: "Size",
    sizes: { s: "Small", m: "Medium", l: "Large" },
    background: "Background",
    backgrounds: { none: "None", semi: "Translucent", solid: "Solid" },
    quality: "Quality",
    auto: "Auto",
    speed: "Speed",
    speedAt: (speed: string) => `Speed: ${speed}`,
    normal: "Normal",
    loading: "Loading",
    back: "Back",
    live: "Live",
    channel: "Channel",
    unmute: "Turn sound on",
    mute: "Mute",
    resumeFrom: (clock: string) => `Resuming from ${clock}`,
    restart: "Start over",
    play: "Play",
    pause: "Pause",
    rewind: (seconds: number) => `Back ${seconds} seconds`,
    forward: (seconds: number) => `Forward ${seconds} seconds`,
    channelDown: "Previous channel",
    channelUp: "Next channel",
    volume: "Volume",
    nextEpisode: "Next episode",
    language: "Audio and subtitles",
    exitPip: "Exit picture-in-picture",
    pip: "Picture-in-picture",
    exitFullscreen: "Exit full screen",
    fullscreen: "Full screen",
    ended: "The end",
    again: "Watch again",
    error: "Couldn't play this",
    errorText: "The signal isn't responding. Check your connection and try again.",
    retry: "Try again",
    upNext: "Up next",
    watchNow: "Watch now",
    nextIn: (seconds: number) => `Next in ${seconds}`,
    hide: "Hide",
  },
});
const NO_TRACKS: StreamTracks = { audio: [], text: [], quality: [], autoQuality: true };

export interface LiveOptions {
  /** Canal y programa: va abajo, en lugar de la línea de tiempo. */
  info: ReactNode;
  /** Dónde entrar al video según su duración (la emisión simulada corre en loop). */
  resolveStart: (duration: number) => number;
  onChannelStep: (delta: 1 | -1) => void;
  /** Número de canal tecleado con el control o el teclado. */
  onChannelNumber: (number: number) => void;
}

export interface NextUp {
  /** "T1 · E3" */
  label: string;
  name: string;
  still: string | null;
  onPlay: () => void;
}

export interface VideoPlayerProps {
  src: string;
  /** Identifica lo que se ve si dos fuentes comparten stream (canales): cambiarlo recarga. */
  sourceId?: string;
  title: string;
  /** Episodio o programa en curso. */
  subtitle?: string | null;
  palette: AuraPalette;
  poster?: string | null;
  /** Segundo desde el que se reanuda (VOD). */
  startTime?: number;
  /** Sin segundo guardado: fracción (0–1) de la duración desde la que arrancar. */
  startFraction?: number;
  live?: LiveOptions | null;
  next?: NextUp | null;
  /** Capítulos del video, si el título los trae: marcas en la línea de tiempo y su nombre. */
  chapters?: readonly ScrubberChapter[];
  /** Idioma original del título, si el catálogo lo sabe: se marca entre los audios. */
  originalLanguage?: string | null;
  /** Subtítulos que se cargan aparte si el stream no trae ninguno (por defecto, los de demo). */
  fallbackSubtitles?: readonly SideloadedText[];
  onExit: () => void;
  /** Avance (cada 5 s reproduciendo, al pausar, al salir y al ocultar la pestaña). */
  onProgress?: (position: number, duration: number) => void;
  /** Cada 5 s de reproducción real (también en vivo): los segundos mirados. */
  onWatchTick?: (seconds: number) => void;
  /** El `<video>` montado (Watch Party lo sincroniza con el anfitrión). */
  onVideoElement?: (video: HTMLVideoElement | null) => void;
  /**
   * Capa propia sobre el video (dentro de la pantalla completa), p. ej. la Watch Party. Desde
   * `sm`, el encabezado le deja libre la esquina superior derecha (el título se corta antes).
   */
  overlay?: (state: { controlsVisible: boolean }) => ReactNode;
}

type Panel = "language" | "speed" | "settings";

const PANEL_FOCUS: Record<Panel, string> = {
  language: "player:language",
  speed: "player:speed",
  settings: "player:settings",
};

interface KeyHandlers {
  act: (action: PlayerAction) => void;
  poke: () => void;
  showControls: boolean;
  tv: boolean;
  live: LiveOptions | null;
  typeDigit: (digit: string) => void;
}
type FlashKind = "play" | "pause" | "back" | "forward";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Espera los metadatos del video (duración) si todavía no llegaron. */
function whenMetadata(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) return Promise.resolve();
  return new Promise((resolve) => {
    video.addEventListener("loadedmetadata", () => resolve(), { once: true });
  });
}

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

type PitchVideo = HTMLVideoElement & {
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

/** Cambia la velocidad sin cambiar el tono de las voces. */
function applyRate(video: HTMLVideoElement, rate: number) {
  const target = video as PitchVideo;
  target.preservesPitch = true;
  if ("mozPreservesPitch" in target) target.mozPreservesPitch = true;
  if ("webkitPreservesPitch" in target) target.webkitPreservesPitch = true;
  // Una carga nueva vuelve a la velocidad por defecto: se cambian las dos.
  if (video.defaultPlaybackRate !== rate) video.defaultPlaybackRate = rate;
  if (video.playbackRate !== rate) video.playbackRate = rate;
}

/**
 * Reproductor de Aura sobre Shaka (HLS/DASH) o el `<video>` nativo: controles propios
 * (barra de vidrio abajo, degradé de cine arriba) que se desvanecen solos, línea de tiempo
 * con lo descargado, ±10 s, volumen, velocidad, doblaje y subtítulos (con tamaño y fondo a
 * elección), calidad, pantalla completa, PiP, próximo
 * episodio con cuenta regresiva y Media Session. En TV se maneja con el control (foco
 * encerrado en el player, Back cierra el panel o sale); en desktop, con atajos de teclado;
 * en mobile, tocando (doble toque a los costados salta 10 s).
 */
export function VideoPlayer({
  src,
  sourceId,
  title,
  subtitle,
  palette,
  poster,
  startTime = 0,
  startFraction = 0,
  live = null,
  next = null,
  chapters,
  originalLanguage = null,
  fallbackSubtitles = DEMO_SUBTITLES,
  onExit,
  onProgress,
  onWatchTick,
  onVideoElement,
  overlay,
}: VideoPlayerProps) {
  const tier = useDeviceTier();
  const tv = tier === "tv";
  const mobile = tier === "mobile";
  const reduce = usePrefersReducedMotion();
  const t = useCopy(copy);
  const locale = useLocale();
  const { ref: rootRef, focusKey } = useFocusable<HTMLDivElement>({
    focusKey: "player",
    focusable: tv,
    isFocusBoundary: true,
    trackChildren: true,
    saveLastFocusedChild: true,
  });
  const captionsRef = useRef<HTMLDivElement>(null);
  // El elemento vive en un ref (se le escribe desde handlers y efectos); el estado solo
  // avisa que montó, para enganchar los efectos y los eventos de reproducción.
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    setVideo(element);
  }, []);
  useEffect(() => {
    onVideoElement?.(video);
  }, [onVideoElement, video]);
  const media = useMediaState(video);
  const stream = useRef<StreamHandle | null>(null);

  const [attempt, setAttempt] = useState(0);
  const source = sourceId ? `${sourceId}@${src}` : src;
  const loadKey = `${source}#${attempt}`;
  const [tracks, setTracks] = useState({ key: "", value: NO_TRACKS });
  const [failed, setFailed] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [mutedByPolicy, setMutedByPolicy] = useState(false);
  const [controls, setControls] = useState(true);
  const [activity, setActivity] = useState(0);
  const lastPoke = useRef(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [flash, setFlash] = useState<{ kind: FlashKind; id: number } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [pip, setPip] = useState(false);
  const [support, setSupport] = useState({ fullscreen: false, pip: false });
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [resumedAt, setResumedAt] = useState({ key: "", time: 0 });
  const [nextDismissed, setNextDismissed] = useState<string | null>(null);
  const [digits, setDigits] = useState("");
  const [speedToast, setSpeedToast] = useState<{ label: string; id: number } | null>(null);
  const prefs = usePlaybackPrefs();
  const subtitleStyle = useSubtitleStyle();
  /** En vivo no hay velocidad: siempre la normal (la preferencia queda para lo demás). */
  const speed = live ? DEFAULT_SPEED : prefs.speed;
  const lastTextLanguage = useRef<string | null>(null);
  const lastTap = useRef({ time: 0, side: 0.5 });
  const nextFired = useRef<string | null>(null);

  const error = failed === loadKey;
  const playBlocked = blocked === loadKey && media.paused;
  const currentTracks = tracks.key === loadKey ? tracks.value : NO_TRACKS;
  const loading = !error && !playBlocked && (!media.ready || media.waiting);
  const ended = media.ended && !live;
  const showControls =
    controls || media.paused || panel !== null || scrubbing || error || playBlocked;

  // Últimos callbacks del padre, para los listeners que viven todo el player.
  const latest = useRef({ onProgress, onWatchTick, onExit, live, next });
  useEffect(() => {
    latest.current = { onProgress, onWatchTick, onExit, live, next };
  });

  /* ── Stream ─────────────────────────────────────────────────────────────────────── */

  // Guardar el avance. Va antes que el efecto del stream: al cambiar de episodio, su
  // limpieza guarda la posición del anterior antes de que se descargue.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const save = () => {
      const report = latest.current.onProgress;
      if (report && video.duration > 0 && Number.isFinite(video.duration)) {
        report(video.currentTime, video.duration);
      }
    };
    const interval = window.setInterval(() => {
      if (video.paused) return;
      save();
      // Solo cuenta si el video avanza (no buffereando) y se ve (pestaña visible).
      if (video.readyState >= 3 && !video.ended && document.visibilityState === "visible") {
        latest.current.onWatchTick?.(5);
      }
    }, 5000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") save();
    };
    for (const type of ["pause", "seeked", "ended"]) video.addEventListener(type, save);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      save();
      window.clearInterval(interval);
      for (const type of ["pause", "seeked", "ended"]) video.removeEventListener(type, save);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [video, src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    let handle: StreamHandle | null = null;
    const key = `${source}#${attempt}`;
    const fail = () => {
      if (!cancelled) setFailed(key);
    };
    const refresh = () => {
      if (!cancelled && handle) setTracks({ key, value: handle.tracks() });
    };
    const onVideoError = () => fail();
    video.addEventListener("error", onVideoError);
    // Una carga colgada (sin error ni datos) también es una señal caída.
    const watchdog = window.setTimeout(() => {
      if (video.readyState < HTMLMediaElement.HAVE_METADATA) fail();
    }, LOAD_TIMEOUT);

    const autoplay = async () => {
      try {
        await video.play();
      } catch (reason) {
        if (cancelled || (reason instanceof DOMException && reason.name === "AbortError")) return;
        if (!(reason instanceof DOMException && reason.name === "NotAllowedError")) throw reason;
        // Sin un gesto previo el navegador no deja reproducir con sonido: arranca mudo.
        video.muted = true;
        try {
          await video.play();
          if (!cancelled) setMutedByPolicy(true);
        } catch {
          if (!cancelled) setBlocked(key);
        }
      }
    };

    const start = async () => {
      const liveStart = latest.current.live?.resolveStart;
      const resolve =
        liveStart ??
        (startFraction > 0 && startFraction < 1
          ? (duration: number) => duration * startFraction
          : null);
      handle = await attachStream(video, src, {
        startTime: resolve ? 0 : startTime,
        textContainer: captionsRef.current,
        onTracksChange: refresh,
        onError: fail,
        locale,
        preferredAudio: getPlaybackPrefs().audio,
        preferredText: getPlaybackPrefs().text,
        originalLanguage,
        fallbackText: fallbackSubtitles,
      });
      if (cancelled) {
        void handle.destroy();
        return;
      }
      stream.current = handle;
      refresh();
      if (resolve) {
        await whenMetadata(video);
        if (cancelled) return;
        const at = resolve(video.duration);
        video.currentTime = at;
        if (!liveStart) setResumedAt({ key, time: at });
      }
      await autoplay();
    };
    start().catch(fail);

    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
      video.removeEventListener("error", onVideoError);
      video.pause();
      stream.current = null;
      void handle?.destroy();
    };
    // startTime y startFraction solo cuentan al cargar: cambiarlos no recarga el stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video, source, attempt, locale]);

  /* ── Acciones ───────────────────────────────────────────────────────────────────── */

  const poke = useCallback(() => {
    setControls(true);
    const now = Date.now();
    if (now - lastPoke.current > 250) {
      lastPoke.current = now;
      setActivity(now);
    }
  }, []);

  const showFlash = (kind: FlashKind) => setFlash({ kind, id: Date.now() });

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    if (ended) video.currentTime = 0;
    void video.play().catch(() => undefined);
  };
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      play();
      showFlash("play");
    } else {
      video.pause();
      showFlash("pause");
    }
  };
  const seekTo = (time: number) => {
    const video = videoRef.current;
    if (!video || live) return;
    video.currentTime = clamp(time, 0, Math.max(0, media.duration - 0.5));
  };
  const seekBy = (delta: number) => {
    const video = videoRef.current;
    if (!video || live) return;
    seekTo(video.currentTime + delta);
    showFlash(delta < 0 ? "back" : "forward");
  };
  const setVolume = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = clamp(value, 0, 1);
    video.muted = value <= 0;
    if (value > 0) setMutedByPolicy(false);
  };
  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    if (!video.muted) {
      setMutedByPolicy(false);
      if (video.volume === 0) video.volume = 0.5;
    }
  };
  const selectAudio = (id: string) => {
    stream.current?.selectAudio(id);
    const language = currentTracks.audio.find((track) => track.id === id)?.language;
    if (language) setPlaybackPrefs({ audio: language });
  };
  const selectText = (id: string | null) => {
    const active = currentTracks.text.find((track) => track.active);
    if (active?.language) lastTextLanguage.current = active.language;
    stream.current?.selectText(id);
    const chosen = id === null ? null : currentTracks.text.find((track) => track.id === id);
    // Se recuerda el idioma (o que van apagados) para el próximo título.
    if (id === null || chosen?.language) setPlaybackPrefs({ text: chosen?.language ?? null });
  };
  const signs = useSignsToggle();
  const toggleCaptions = () => {
    const text = currentTracks.text.map((track) => ({ ...track, language: track.language ?? "" }));
    if (text.some((track) => track.active)) {
      selectText(null);
      return;
    }
    const wanted =
      matchLanguage(text, lastTextLanguage.current) ?? matchLanguage(text, locale) ?? text[0];
    if (wanted) selectText(wanted.id);
  };
  const setSpeed = (value: number) => {
    if (live) return;
    setPlaybackPrefs({ speed: value });
    setSpeedToast({ label: formatSpeed(value, locale), id: Date.now() });
  };
  const toggleFullscreen = () => {
    const root = rootRef.current;
    if (!root) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (root.requestFullscreen) {
      void root.requestFullscreen().catch(() => undefined);
    } else {
      // iPhone: solo el video entra en pantalla completa (con los subtítulos nativos).
      (videoRef.current as FullscreenVideo | null)?.webkitEnterFullscreen?.();
    }
  };
  const togglePip = () => {
    const video = videoRef.current;
    if (!video) return;
    if (document.pictureInPictureElement) {
      void document.exitPictureInPicture().catch(() => undefined);
    } else {
      void video.requestPictureInPicture().catch(() => undefined);
    }
  };
  const selectOption = (section: string, option: string) => {
    switch (section) {
      case "audio":
        selectAudio(option);
        break;
      case "text":
        selectText(option === "off" ? null : option);
        break;
      case "quality":
        stream.current?.selectQuality(option);
        break;
      case "speed":
        setSpeed(Number(option));
        break;
      case "size":
        setSubtitleStyle({ size: SUBTITLE_SIZES.find((size) => size === option) });
        break;
      case "background":
        setSubtitleStyle({
          background: SUBTITLE_BACKGROUNDS.find((background) => background === option),
        });
        break;
    }
  };
  const closePanel = () => {
    setPanel(null);
    if (tv && panel) void setFocus(PANEL_FOCUS[panel]);
  };
  const togglePanel = (target: Panel) => setPanel((value) => (value === target ? null : target));

  const act = (action: PlayerAction) => {
    switch (action) {
      case "toggle":
        togglePlay();
        break;
      case "play":
        play();
        break;
      case "pause":
        videoRef.current?.pause();
        break;
      case "seek-back":
        seekBy(-SEEK_STEP);
        break;
      case "seek-forward":
        seekBy(SEEK_STEP);
        break;
      case "volume-up":
        setVolume((media.muted ? 0 : media.volume) + 0.1);
        break;
      case "volume-down":
        setVolume(media.volume - 0.1);
        break;
      case "mute":
        toggleMute();
        break;
      case "fullscreen":
        toggleFullscreen();
        break;
      case "captions":
        toggleCaptions();
        break;
      case "speed-up":
        setSpeed(stepSpeed(speed, 1));
        break;
      case "speed-down":
        setSpeed(stepSpeed(speed, -1));
        break;
      case "back":
        if (panel) closePanel();
        else onExit();
        return;
      case "channel-up":
        live?.onChannelStep(1);
        break;
      case "channel-down":
        live?.onChannelStep(-1);
        break;
    }
    poke();
  };

  /* ── Teclado y control remoto ───────────────────────────────────────────────────── */

  const keys = useRef<KeyHandlers | null>(null);
  useEffect(() => {
    keys.current = {
      act,
      poke,
      showControls,
      tv,
      live,
      typeDigit: (digit) => setDigits((value) => (value + digit).slice(-3)),
    };
  });

  useEffect(() => {
    const REMOTE: Partial<Record<string, PlayerAction>> = {
      "play-pause": "toggle",
      play: "play",
      pause: "pause",
      stop: "pause",
      "fast-forward": "seek-forward",
      rewind: "seek-back",
      "channel-up": "channel-up",
      "channel-down": "channel-down",
    };
    const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter"];

    // Fase de captura: antes que la navegación espacial y que <FocusRoot>.
    const onCapture = (event: KeyboardEvent) => {
      const k = keys.current;
      if (!k) return;
      const remote = remoteAction(event);
      if (remote === "back") {
        if (event.key === "Backspace" && isTextInput(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        k.act("back");
        return;
      }
      const mapped = remote ? REMOTE[remote] : undefined;
      if (mapped) {
        event.preventDefault();
        event.stopPropagation();
        k.act(mapped);
        return;
      }
      if (k.live && /^[0-9]$/.test(event.key) && !isTextInput(event.target)) {
        event.preventDefault();
        k.typeDigit(event.key);
        return;
      }
      if (!k.showControls && ARROWS.includes(event.key)) {
        // Con los controles ocultos, la primera tecla los muestra (y no mueve el foco).
        event.preventDefault();
        event.stopPropagation();
        if (k.live && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
          k.act(event.key === "ArrowUp" ? "channel-up" : "channel-down");
        } else if (!k.live && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          k.act(event.key === "ArrowLeft" ? "seek-back" : "seek-forward");
        } else {
          k.poke();
        }
        return;
      }
      k.poke();
    };

    // Atajos de escritorio, después de que cada control resolvió sus teclas.
    const onBubble = (event: KeyboardEvent) => {
      const k = keys.current;
      if (!k || k.tv || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
        return;
      if (isTextInput(event.target)) return;
      const onControl =
        event.target instanceof HTMLElement &&
        event.target.closest("button, a, [role='slider']") !== null;
      let action = shortcutAction(event.key);
      if (action === "toggle" && event.key === " " && onControl) action = null;
      if (!action) {
        const arrows: Partial<Record<string, PlayerAction>> = {
          ArrowLeft: "seek-back",
          ArrowRight: "seek-forward",
          ArrowUp: "volume-up",
          ArrowDown: "volume-down",
        };
        action = arrows[event.key] ?? null;
      }
      if (!action) return;
      event.preventDefault();
      k.act(action);
    };

    window.addEventListener("keydown", onCapture, { capture: true });
    window.addEventListener("keydown", onBubble);
    return () => {
      window.removeEventListener("keydown", onCapture, { capture: true });
      window.removeEventListener("keydown", onBubble);
    };
  }, []);

  // Velocidad: se aplica al elegirla y otra vez con cada carga (un stream nuevo la resetea).
  useEffect(() => {
    if (video) applyRate(video, speed);
  }, [video, speed, loadKey, media.ready]);

  useEffect(() => {
    if (!speedToast) return;
    const id = window.setTimeout(() => setSpeedToast(null), SPEED_TOAST);
    return () => window.clearTimeout(id);
  }, [speedToast]);

  // Número de canal: se confirma 1,2 s después de la última tecla.
  useEffect(() => {
    if (!digits) return;
    const id = window.setTimeout(() => {
      latest.current.live?.onChannelNumber(Number(digits));
      setDigits("");
    }, 1200);
    return () => window.clearTimeout(id);
  }, [digits]);

  /* ── Visibilidad de los controles, pantalla completa, PiP, Media Session ────────── */

  useEffect(() => {
    if (!controls || media.paused || panel || scrubbing || error) return;
    const id = window.setTimeout(() => setControls(false), HIDE_AFTER);
    return () => window.clearTimeout(id);
  }, [controls, media.paused, panel, scrubbing, error, activity]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const id = window.requestAnimationFrame(() => {
      setSupport({
        fullscreen:
          !tv &&
          (document.fullscreenEnabled || "webkitEnterFullscreen" in (video as FullscreenVideo)),
        pip: !tv && document.pictureInPictureEnabled === true && !video.disablePictureInPicture,
      });
    });
    const onFullscreen = () => setFullscreen(document.fullscreenElement === rootRef.current);
    const onEnterPip = () => setPip(true);
    const onLeavePip = () => setPip(false);
    document.addEventListener("fullscreenchange", onFullscreen);
    video.addEventListener("enterpictureinpicture", onEnterPip);
    video.addEventListener("leavepictureinpicture", onLeavePip);
    return () => {
      window.cancelAnimationFrame(id);
      document.removeEventListener("fullscreenchange", onFullscreen);
      video.removeEventListener("enterpictureinpicture", onEnterPip);
      video.removeEventListener("leavepictureinpicture", onLeavePip);
    };
  }, [video, tv, rootRef]);

  useEffect(() => {
    if (!tv) return;
    const id = window.requestAnimationFrame(() => void setFocus("player:toggle"));
    return () => window.cancelAnimationFrame(id);
  }, [tv]);

  const hasNext = next !== null;
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({
      title: subtitle ? `${title} · ${subtitle}` : title,
      artist: "Aura",
      artwork: poster ? [{ src: poster, sizes: "780x439", type: "image/jpeg" }] : [],
    });
    const handlers: [MediaSessionAction, MediaSessionActionHandler | null][] = [
      ["play", () => void video.play().catch(() => undefined)],
      ["pause", () => video.pause()],
      ["seekbackward", live ? null : () => (video.currentTime -= SEEK_STEP)],
      ["seekforward", live ? null : () => (video.currentTime += SEEK_STEP)],
      ["seekto", live ? null : (details) => (video.currentTime = details.seekTime ?? 0)],
      ["nexttrack", hasNext ? () => latest.current.next?.onPlay() : null],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Acción no soportada por este navegador.
      }
    }
    return () => {
      session.metadata = null;
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // Idem.
        }
      }
    };
  }, [video, title, subtitle, poster, live, hasNext]);

  /* ── Próximo episodio ───────────────────────────────────────────────────────────── */

  const remaining = Math.max(0, media.duration - media.currentTime);
  const nextVisible =
    next !== null &&
    nextDismissed !== src &&
    media.duration > NEXT_LEAD * 2 &&
    (media.ended || remaining <= NEXT_LEAD);
  const nextIn = Math.max(0, Math.ceil(remaining - NEXT_AT));

  useEffect(() => {
    if (!nextVisible || nextIn > 0 || nextFired.current === src) return;
    nextFired.current = src;
    latest.current.next?.onPlay();
  }, [nextVisible, nextIn, src]);

  useEffect(() => {
    if (tv && nextVisible) void setFocus("player:next");
  }, [tv, nextVisible]);

  /* ── Superficie (mouse y touch) ─────────────────────────────────────────────────── */

  const onSurfaceUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") {
      if (event.button === 0) togglePlay();
      poke();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const side = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
    const now = event.timeStamp;
    const previous = lastTap.current;
    lastTap.current = { time: now, side };
    if (!live && now - previous.time < 320 && Math.abs(previous.side - side) < 0.2) {
      if (side < 0.38) seekBy(-SEEK_STEP);
      else if (side > 0.62) seekBy(SEEK_STEP);
      else togglePlay();
      setControls(true);
      return;
    }
    setControls((value) => !value);
  };

  /* ── Paneles ────────────────────────────────────────────────────────────────────── */

  const audioTracks = currentTracks.audio;
  const textActive = currentTracks.text.some((track) => track.active);
  const languageSections: PanelSection[] = [
    {
      id: "audio",
      title: t.dubbing,
      // Sin pistas informadas (MP4, o todavía cargando) el único audio es el del video.
      options:
        audioTracks.length > 0
          ? audioTracks
          : [{ id: "original", label: t.originalAudio, active: true }],
      hint: audioTracks.length > 1 ? undefined : t.singleAudio,
    },
    {
      id: "text",
      title: t.subtitles,
      options: [{ id: "off", label: t.off, active: !textActive }, ...currentTracks.text],
      hint: currentTracks.text.length > 0 ? undefined : t.noSubtitles,
    },
  ];
  const languageFooter: PanelFooter = {
    title: t.appearance,
    groups: [
      {
        id: "size",
        title: t.size,
        options: SUBTITLE_SIZES.map((size) => ({
          id: size,
          label: size.toUpperCase(),
          description: `${t.size}: ${t.sizes[size]}`,
          active: subtitleStyle.size === size,
        })),
      },
      {
        id: "background",
        title: t.background,
        options: SUBTITLE_BACKGROUNDS.map((background) => ({
          id: background,
          label: t.backgrounds[background],
          description: `${t.background}: ${t.backgrounds[background]}`,
          active: subtitleStyle.background === background,
        })),
      },
    ],
  };
  const speedLabel = formatSpeed(speed, locale);
  const speedSections: PanelSection[] = [
    {
      id: "speed",
      title: t.speed,
      options: SPEEDS.map((option) => ({
        id: String(option),
        label:
          option === DEFAULT_SPEED
            ? `${formatSpeed(option, locale)} · ${t.normal}`
            : formatSpeed(option, locale),
        active: speed === option,
      })),
    },
  ];
  const settingsSections: PanelSection[] =
    currentTracks.quality.length > 1
      ? [
          {
            id: "quality",
            title: t.quality,
            options: [
              { id: "auto", label: t.auto, active: currentTracks.autoQuality },
              ...currentTracks.quality.map((option) => ({
                ...option,
                active: !currentTracks.autoQuality && option.active,
              })),
            ],
          },
        ]
      : [];
  const panels: Record<Panel, { label: string; sections: PanelSection[] }> = {
    language: { label: t.language, sections: languageSections },
    speed: { label: t.speed, sections: speedSections },
    settings: { label: t.quality, sections: settingsSections },
  };

  const resumeFrom = startTime > 0 ? startTime : resumedAt.key === loadKey ? resumedAt.time : 0;
  const resumeVisible =
    !live &&
    resumeFrom > 0 &&
    !resumeDismissed &&
    media.ready &&
    media.currentTime >= resumeFrom - 1 &&
    media.currentTime - resumeFrom < 8;

  const VolumeIcon =
    media.muted || media.volume === 0 ? VolumeX : media.volume < 0.5 ? Volume1 : Volume2;
  const hidden = !showControls;

  // Transporte: en la barra (desktop y TV) o grande al centro (celular); nunca en los dos.
  const toggleButton = (size: ControlSize) => (
    <ControlButton
      label={media.paused ? t.play : t.pause}
      focusKey="player:toggle"
      size={size}
      tone="solid"
      onClick={togglePlay}
    >
      {media.paused ? (
        <Play aria-hidden className="ml-0.5 fill-current" />
      ) : (
        <Pause aria-hidden className="fill-current" />
      )}
    </ControlButton>
  );
  const seekBackButton = (size: ControlSize) => (
    <ControlButton
      label={t.rewind(SEEK_STEP)}
      focusKey="player:back10"
      size={size}
      tone={size === "xl" ? "glass" : "ghost"}
      onClick={() => seekBy(-SEEK_STEP)}
    >
      <RotateCcw aria-hidden />
    </ControlButton>
  );
  const seekForwardButton = (size: ControlSize) => (
    <ControlButton
      label={t.forward(SEEK_STEP)}
      focusKey="player:forward10"
      size={size}
      tone={size === "xl" ? "glass" : "ghost"}
      onClick={() => seekBy(SEEK_STEP)}
    >
      <RotateCw aria-hidden />
    </ControlButton>
  );

  return (
    <FocusContext.Provider value={focusKey}>
      <div
        ref={rootRef}
        data-player
        data-controls={hidden ? "hidden" : "visible"}
        data-subtitle-size={subtitleStyle.size}
        data-subtitle-background={subtitleStyle.background}
        style={auraStyle(palette)}
        onPointerMove={(event) => {
          if (event.pointerType === "mouse") poke();
        }}
        className={cn(
          "fixed inset-0 z-[70] overflow-hidden bg-black text-text-primary select-none",
          hidden && "cursor-none",
        )}
      >
        {/* Los subtítulos van por el contenedor de Shaka (con estilo propio). */}
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <video
          ref={attachVideo}
          aria-label={subtitle ? `${title}: ${subtitle}` : title}
          playsInline
          preload="auto"
          loop={Boolean(live)}
          poster={poster ?? undefined}
          className="absolute inset-0 size-full bg-black object-contain"
        />
        <div
          ref={captionsRef}
          className="pointer-events-none absolute inset-0 z-10 [&>.shaka-text-container]:absolute [&>.shaka-text-container]:inset-0"
        />
        <div
          aria-hidden
          onPointerUp={onSurfaceUp}
          onDoubleClick={() => {
            if (!tv) toggleFullscreen();
          }}
          className="absolute inset-0 z-10"
        />

        {/* Degradés de cine (arriba y abajo) y tinte del aura: la legibilidad sale de la luz. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 z-20 transition-opacity duration-500 ease-(--ease-standard)",
            hidden && "opacity-0",
          )}
        >
          <div className="absolute inset-x-0 top-0 h-56 bg-linear-to-b from-black/85 via-black/40 to-transparent tv:h-72" />
          <div className="absolute inset-x-0 bottom-0 h-[26rem] bg-linear-to-t from-black/90 via-black/45 to-transparent" />
          <div
            className="absolute inset-x-0 bottom-0 h-80 mix-blend-screen"
            style={{
              backgroundImage:
                "radial-gradient(70% 90% at 12% 115%, color-mix(in oklab, var(--aura-1) 34%, transparent), transparent 70%), radial-gradient(55% 80% at 92% 120%, color-mix(in oklab, var(--aura-2) 26%, transparent), transparent 70%)",
            }}
          />
          {/* En pausa la imagen baja un punto: el cromo pasa al frente. */}
          <div
            className={cn(
              "absolute inset-0 bg-black/30 opacity-0 transition-opacity duration-500",
              media.paused && media.ready && !ended && "opacity-100",
            )}
          />
        </div>

        {loading && (
          <div
            role="status"
            aria-label={t.loading}
            className="pointer-events-none absolute inset-0 z-20 grid place-items-center"
          >
            <PlayerSpinner className="tv:size-28" />
          </div>
        )}

        <AnimatePresence>
          {flash &&
            (flash.kind === "play" || flash.kind === "pause" ? (
              // Pulso central: el ícono en un disco de vidrio y un anillo que se abre.
              <motion.div
                key={flash.id}
                aria-hidden
                style={{ x: "-50%", y: "-50%" }}
                initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: reduce ? 1 : 1.35 }}
                transition={{ duration: 0.26, ease: [0.2, 0, 0, 1] }}
                onAnimationComplete={() =>
                  setFlash((value) => (value?.id === flash.id ? null : value))
                }
                className="pointer-events-none absolute top-1/2 left-1/2 z-20 grid size-28 place-items-center tv:size-40"
              >
                <span className="absolute inset-0 rounded-full bg-black/45 inset-ring inset-ring-white/25 backdrop-blur-md lite:backdrop-blur-none" />
                <span className="absolute -inset-3 rounded-full border border-white/25" />
                {flash.kind === "play" ? (
                  <Play className="relative ml-1 size-11 fill-current tv:size-16" />
                ) : (
                  <Pause className="relative size-11 fill-current tv:size-16" />
                )}
              </motion.div>
            ) : (
              // Salto de 10 s: una onda de luz desde el borde del lado que se tocó.
              <motion.div
                key={flash.id}
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
                onAnimationComplete={() =>
                  setFlash((value) => (value?.id === flash.id ? null : value))
                }
                className={cn(
                  "pointer-events-none absolute inset-y-0 z-20 flex w-[38%] items-center",
                  flash.kind === "back" ? "left-0 justify-start" : "right-0 justify-end",
                )}
                style={{
                  backgroundImage: `radial-gradient(ellipse 100% 70% at ${
                    flash.kind === "back" ? "0%" : "100%"
                  } 50%, rgb(255 255 255 / 0.16), transparent 70%)`,
                }}
              >
                <span className="mx-[18%] flex flex-col items-center gap-1">
                  {flash.kind === "back" ? (
                    <RotateCcw className="size-9 tv:size-12" />
                  ) : (
                    <RotateCw className="size-9 tv:size-12" />
                  )}
                  <span className="font-display text-body font-semibold tabular-nums">
                    {flash.kind === "back" ? "−" : "+"}
                    {SEEK_STEP} s
                  </span>
                </span>
              </motion.div>
            ))}
        </AnimatePresence>

        {/* Arriba: volver, título y episodio. */}
        <header
          className={cn(
            "absolute inset-x-0 top-0 z-30 flex items-center gap-4 px-[max(1rem,var(--safe-x))] pt-[max(1rem,var(--safe-y),env(safe-area-inset-top))] transition-[opacity,transform] duration-500 ease-(--ease-standard) tv:gap-6 desktop:px-[max(2rem,var(--safe-x))] desktop:pt-6",
            overlay
              ? "sm:pr-[min(27rem,50%)] desktop:pr-[min(27rem,50%)]"
              : "pr-[max(4.5rem,var(--safe-x))] sm:pr-[max(8rem,var(--safe-x))]",
            hidden && "pointer-events-none [transform:translateY(-0.75rem)] opacity-0",
          )}
        >
          <ControlButton label={t.back} focusKey="player:back" tone="glass" onClick={onExit}>
            <ArrowLeft aria-hidden />
          </ControlButton>
          <span aria-hidden className="h-9 w-px shrink-0 bg-white/20 tv:h-12" />
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate font-display text-title leading-tight font-semibold tv:text-headline">
                {title}
              </h1>
              {live && (
                <Badge variant="live" className="shrink-0">
                  {t.live}
                </Badge>
              )}
            </div>
            {subtitle && (
              <p className="truncate text-body text-white/70 tv:text-lead">{subtitle}</p>
            )}
          </div>
        </header>

        {(mutedByPolicy && media.muted) || resumeVisible || digits || speedToast ? (
          <div className="absolute top-[max(5.75rem,calc(var(--safe-y)+4.75rem))] left-1/2 z-30 flex [transform:translateX(-50%)] flex-col items-center gap-2 tv:top-[calc(var(--safe-y)+7rem)]">
            {digits && (
              <p
                role="status"
                className="glass-strong rounded-lg px-6 py-3 font-display text-headline font-semibold tabular-nums"
              >
                {t.channel} {digits}
                <span className="animate-pulse text-aura-1">_</span>
              </p>
            )}
            {speedToast && (
              <p
                role="status"
                data-speed-toast
                className="glass-strong flex items-center gap-2.5 rounded-full px-5 py-2 font-display text-title font-semibold tabular-nums tv:px-7 tv:py-3 tv:text-headline [&_svg]:size-5 [&_svg]:text-aura-1 tv:[&_svg]:size-7"
              >
                <Gauge aria-hidden />
                {speedToast.label}
              </p>
            )}
            {mutedByPolicy && media.muted && (
              <FocusableButton
                focusKey="player:unmute"
                remember={false}
                onClick={toggleMute}
                className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "rounded-full")}
              >
                <VolumeX aria-hidden />
                {t.unmute}
              </FocusableButton>
            )}
            {resumeVisible && (
              <p className="glass-strong flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-4 text-body">
                <span>{t.resumeFrom(formatClock(resumeFrom))}</span>
                <FocusableButton
                  focusKey="player:restart"
                  remember={false}
                  onClick={() => {
                    setResumeDismissed(true);
                    seekTo(0);
                  }}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "rounded-full")}
                >
                  {t.restart}
                </FocusableButton>
              </p>
            )}
          </div>
        ) : null}

        {/* Celular: play y ±10 s grandes, al centro (el pulgar llega sin estirarse). */}
        {mobile && !loading && !error && !playBlocked && !(ended && !next) && (
          <div
            className={cn(
              "pointer-events-none absolute inset-0 z-30 flex items-center justify-center gap-7 transition-opacity duration-500 ease-(--ease-standard)",
              hidden && "opacity-0",
            )}
          >
            <div className={cn("flex items-center gap-7", !hidden && "pointer-events-auto")}>
              {!live && seekBackButton("xl")}
              {toggleButton("hero")}
              {!live && seekForwardButton("xl")}
            </div>
          </div>
        )}

        {/* Abajo: barra de control de vidrio con la línea de tiempo (o el canal) y los botones. */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 z-30 px-[max(0.5rem,calc(var(--safe-x)-0.75rem))] pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-500 ease-(--ease-standard) tv:pb-[calc(var(--safe-y)-1rem)] desktop:px-[max(1.25rem,calc(var(--safe-x)-0.75rem))] desktop:pb-5",
            hidden && "pointer-events-none [transform:translateY(0.75rem)] opacity-0",
          )}
        >
          <div className="relative flex flex-col gap-0.5 rounded-xl px-3 pt-2 pb-2 tv:gap-3 tv:px-6 tv:pt-4 tv:pb-5 desktop:px-5 desktop:pt-3 desktop:pb-3">
            {/* El vidrio va en una capa hermana (los paneles que se abren arriba también son de vidrio). */}
            <span aria-hidden className="glass absolute inset-0 -z-10 rounded-xl" />
            <span
              aria-hidden
              className="absolute inset-x-8 top-0 -z-10 h-px bg-linear-to-r from-transparent via-white/40 to-transparent"
            />
            {live ? (
              live.info
            ) : (
              <div className="flex items-center gap-3 tv:gap-5">
                <span className="min-w-11 text-caption font-medium text-text-primary tabular-nums tv:min-w-16 tv:text-body">
                  {formatClock(media.currentTime)}
                </span>
                <Scrubber
                  current={media.currentTime}
                  duration={media.duration}
                  buffered={media.bufferedEnd}
                  step={SEEK_STEP}
                  chapters={chapters}
                  onSeek={(time) => {
                    seekTo(time);
                    poke();
                  }}
                  onScrubChange={setScrubbing}
                />
                <span className="min-w-11 text-right text-caption text-white/65 tabular-nums tv:min-w-16 tv:text-body">
                  -{formatClock(remaining)}
                </span>
              </div>
            )}
            <div className="flex items-center gap-1 tv:gap-3">
              {/* Transporte (en el celular va al centro de la pantalla). */}
              {!mobile && (
                <div className="flex items-center gap-1 tv:gap-3">
                  {toggleButton("lg")}
                  {!live && seekBackButton("md")}
                  {!live && seekForwardButton("md")}
                </div>
              )}
              {live && (
                <div className="flex items-center gap-1 tv:gap-3">
                  <ControlButton
                    label={t.channelDown}
                    focusKey="player:channel-down"
                    onClick={() => live.onChannelStep(-1)}
                  >
                    <ChevronDown aria-hidden />
                  </ControlButton>
                  <ControlButton
                    label={t.channelUp}
                    focusKey="player:channel-up"
                    onClick={() => live.onChannelStep(1)}
                  >
                    <ChevronUp aria-hidden />
                  </ControlButton>
                </div>
              )}
              {!tv && (
                <>
                  {!mobile && <Divider />}
                  <div className="group/volume flex items-center rounded-full transition-colors duration-(--duration-base) focus-within:bg-white/8 hover:bg-white/8">
                    <ControlButton
                      label={media.muted ? t.unmute : t.mute}
                      focusKey="player:mute"
                      onClick={toggleMute}
                    >
                      <VolumeIcon aria-hidden />
                    </ControlButton>
                    {tier === "desktop" && (
                      <div className="w-0 overflow-hidden opacity-0 transition-[width,opacity] duration-(--duration-base) ease-(--ease-standard) group-focus-within/volume:w-28 group-focus-within/volume:opacity-100 group-hover/volume:w-28 group-hover/volume:opacity-100">
                        <Slider
                          label={t.volume}
                          min={0}
                          max={100}
                          step={5}
                          value={[media.muted ? 0 : Math.round(media.volume * 100)]}
                          onValueChange={([value]) => setVolume((value ?? 0) / 100)}
                          formatValue={(value) => `${Math.round(value)} %`}
                          className="mr-4 ml-1 w-22"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}
              <div className="flex-1" />
              {next && !nextVisible && (
                <>
                  <FocusableButton
                    focusKey="player:next-button"
                    remember={false}
                    onClick={next.onPlay}
                    className={cn(
                      "flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-caption font-semibold text-text-primary inset-ring inset-ring-white/18 outline-none tv:h-15 tv:px-6 tv:text-body mobile:size-11 mobile:justify-center mobile:px-0 mobile:inset-ring-0",
                      "transition-[background-color,transform] duration-(--duration-fast) ease-(--ease-standard) hover:bg-white/12 focus-visible:bg-white/14 active:[transform:scale(0.96)]",
                      "data-[focused=true]:[transform:scale(1.06)] data-[focused=true]:bg-white data-[focused=true]:text-black [&_svg]:size-5 tv:[&_svg]:size-7 mobile:[&_svg]:size-6",
                    )}
                  >
                    <SkipForward aria-hidden />
                    <span className="mobile:sr-only">{t.nextEpisode}</span>
                  </FocusableButton>
                  <Divider />
                </>
              )}
              <div className="flex items-center gap-1 tv:gap-3">
                <ControlButton
                  label={signs.label}
                  focusKey="player:signs"
                  active={signs.enabled}
                  onClick={signs.toggle}
                >
                  <Hand aria-hidden />
                </ControlButton>
                {!live && (
                  <PillButton
                    label={t.speedAt(speedLabel)}
                    focusKey="player:speed"
                    active={panel === "speed"}
                    onClick={() => togglePanel("speed")}
                  >
                    <Gauge aria-hidden className="mobile:hidden" />
                    <span className="tabular-nums">{speedLabel}</span>
                  </PillButton>
                )}
                <PillButton
                  label={t.language}
                  focusKey="player:language"
                  active={panel === "language"}
                  onClick={() => togglePanel("language")}
                >
                  <Captions aria-hidden />
                  <span className="max-lg:hidden mobile:hidden">{t.language}</span>
                </PillButton>
                {settingsSections.length > 0 && (
                  <ControlButton
                    label={t.quality}
                    focusKey="player:settings"
                    active={panel === "settings"}
                    onClick={() => togglePanel("settings")}
                  >
                    <Settings aria-hidden />
                  </ControlButton>
                )}
                {support.pip && (
                  <ControlButton
                    label={pip ? t.exitPip : t.pip}
                    focusKey="player:pip"
                    className="max-sm:hidden"
                    onClick={togglePip}
                  >
                    <PictureInPicture2 aria-hidden />
                  </ControlButton>
                )}
                {support.fullscreen && (
                  <ControlButton
                    label={fullscreen ? t.exitFullscreen : t.fullscreen}
                    focusKey="player:fullscreen"
                    onClick={toggleFullscreen}
                  >
                    {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
                  </ControlButton>
                )}
              </div>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {panel && (
            <SettingsPanel
              key={panel}
              label={panels[panel].label}
              sections={panels[panel].sections}
              footer={panel === "language" ? languageFooter : undefined}
              onSelect={selectOption}
              tv={tv}
              onClose={closePanel}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {next && nextVisible && (
            <NextCard
              key={src}
              next={next}
              seconds={nextIn}
              paused={media.paused && !media.ended}
              reduce={reduce}
              onDismiss={() => {
                setNextDismissed(src);
                if (tv) void setFocus("player:toggle");
              }}
            />
          )}
        </AnimatePresence>

        {ended && !next && (
          <Overlay icon={<Check aria-hidden />}>
            <p className="eyebrow text-aura-1">{t.ended}</p>
            <p className="font-display text-headline font-semibold text-balance">{title}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <FocusableButton
                focusKey="player:replay"
                remember={false}
                onClick={play}
                className={cn(buttonVariants({ variant: "primary" }), overlayFocus)}
              >
                <RefreshCw aria-hidden />
                {t.again}
              </FocusableButton>
              <FocusableButton
                focusKey="player:exit"
                remember={false}
                onClick={onExit}
                className={cn(buttonVariants({ variant: "secondary" }), overlayFocus)}
              >
                <ArrowLeft aria-hidden />
                {t.back}
              </FocusableButton>
            </div>
          </Overlay>
        )}

        {error && (
          <Overlay role="alert" tone="danger" icon={<WifiOff aria-hidden />}>
            <p className="font-display text-title font-semibold">{t.error}</p>
            <p className="max-w-sm text-body text-text-secondary">{t.errorText}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <FocusableButton
                focusKey="player:retry"
                remember={false}
                onClick={() => setAttempt((value) => value + 1)}
                className={cn(buttonVariants({ variant: "primary" }), overlayFocus)}
              >
                <RefreshCw aria-hidden />
                {t.retry}
              </FocusableButton>
              <FocusableButton
                focusKey="player:error-exit"
                remember={false}
                onClick={onExit}
                className={cn(buttonVariants({ variant: "secondary" }), overlayFocus)}
              >
                {t.back}
              </FocusableButton>
            </div>
          </Overlay>
        )}

        {playBlocked && !error && (
          <div className="absolute inset-0 z-30 grid place-items-center">
            <FocusableButton
              focusKey="player:start"
              remember={false}
              aria-label={t.play}
              onClick={play}
              className="grid size-24 place-items-center rounded-full bg-white text-black ring-8 ring-white/20 transition-transform outline-none hover:[transform:scale(1.05)] active:[transform:scale(0.95)] data-[focused=true]:[transform:scale(1.1)] data-[focused=true]:ring-aura-1/70 tv:size-32"
            >
              <Play aria-hidden className="ml-1 size-10 fill-current tv:size-14" />
            </FocusableButton>
          </div>
        )}
        <PlayerSigns
          video={video}
          ready={media.ready}
          hasSubtitles={currentTracks.text.length > 0}
          subtitlesOn={currentTracks.text.some((track) => track.active)}
          onShowSubtitles={() => {
            if (!currentTracks.text.some((track) => track.active)) toggleCaptions();
          }}
          controlsVisible={!hidden}
        />
        {overlay?.({ controlsVisible: !hidden })}
      </div>
    </FocusContext.Provider>
  );
}

const overlayFocus =
  "data-[focused=true]:[transform:scale(1.06)] data-[focused=true]:ring-3 data-[focused=true]:ring-white";

type ControlSize = "md" | "lg" | "xl" | "hero";

const CONTROL_SIZES: Record<ControlSize, string> = {
  md: "size-11 tv:size-15 [&_svg]:size-6 tv:[&_svg]:size-7",
  lg: "size-12 tv:size-18 [&_svg]:size-6 tv:[&_svg]:size-9",
  // Celular: botones grandes al centro de la pantalla.
  xl: "size-16 [&_svg]:size-8",
  hero: "size-20 [&_svg]:size-10",
};

/** Separador fino entre grupos de controles. */
function Divider() {
  return <span aria-hidden className="mx-1.5 h-6 w-px shrink-0 bg-white/16 tv:mx-3 tv:h-9" />;
}

/** Control con texto a la vista (velocidad, audio y subtítulos): una píldora en la barra. */
function PillButton({
  label,
  focusKey,
  onClick,
  active,
  children,
}: {
  label: string;
  focusKey: string;
  onClick: () => void;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <FocusableButton
      focusKey={focusKey}
      remember={false}
      aria-label={label}
      aria-pressed={active || undefined}
      onClick={onClick}
      className={cn(
        "flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-3.5 text-caption font-semibold text-text-primary inset-ring inset-ring-white/18 outline-none tv:h-15 tv:gap-3 tv:px-6 tv:text-body mobile:px-2 mobile:inset-ring-0",
        "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard) hover:bg-white/12 focus-visible:bg-white/14 focus-visible:ring-2 focus-visible:ring-white/60 active:[transform:scale(0.96)]",
        "data-[focused=true]:[transform:scale(1.06)] data-[focused=true]:bg-white data-[focused=true]:text-black [&_svg]:size-5 tv:[&_svg]:size-7 mobile:[&_svg]:size-6",
        active && "bg-white/16 text-aura-1",
      )}
    >
      {children}
    </FocusableButton>
  );
}

function ControlButton({
  label,
  focusKey,
  onClick,
  size = "md",
  tone = "ghost",
  active = false,
  className,
  children,
}: {
  label: string;
  focusKey: string;
  onClick: () => void;
  size?: ControlSize;
  /** `solid`: el botón principal (disco blanco). `glass`: sobre el video, fuera de la barra. */
  tone?: "ghost" | "solid" | "glass";
  active?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <FocusableButton
      focusKey={focusKey}
      remember={false}
      aria-label={label}
      aria-pressed={active || undefined}
      onClick={onClick}
      className={cn(
        "group/ctl relative grid shrink-0 place-items-center rounded-full outline-none",
        "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard) active:[transform:scale(0.94)]",
        CONTROL_SIZES[size],
        tone === "solid" &&
          "bg-white text-black hover:bg-white/90 focus-visible:ring-4 focus-visible:ring-white/35 data-[focused=true]:[transform:scale(1.12)] data-[focused=true]:ring-4 data-[focused=true]:ring-aura-1/80",
        tone === "glass" &&
          "bg-black/35 text-text-primary inset-ring inset-ring-white/22 backdrop-blur-md hover:bg-white/16 focus-visible:bg-white/18 data-[focused=true]:[transform:scale(1.1)] data-[focused=true]:bg-white data-[focused=true]:text-black lite:backdrop-blur-none",
        tone === "ghost" &&
          "text-text-primary hover:bg-white/12 focus-visible:bg-white/14 focus-visible:ring-2 focus-visible:ring-white/60 data-[focused=true]:[transform:scale(1.1)] data-[focused=true]:bg-white data-[focused=true]:text-black",
        active && tone === "ghost" && "bg-white/16 text-aura-1 inset-ring inset-ring-white/20",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-1/2 mb-3 [transform:translateX(-50%)] rounded-md bg-surface-1/95 px-2.5 py-1 text-caption font-medium whitespace-nowrap text-text-primary opacity-0 inset-ring inset-ring-white/14 transition-opacity duration-(--duration-fast) group-hover/ctl:opacity-100 group-hover/ctl:delay-300 tv:hidden mobile:hidden"
      >
        {label}
      </span>
    </FocusableButton>
  );
}

function Overlay({
  children,
  role,
  icon,
  tone = "aura",
}: {
  children: ReactNode;
  role?: "alert";
  icon?: ReactNode;
  tone?: "aura" | "danger";
}) {
  return (
    <div className="absolute inset-0 z-40 grid place-items-center overflow-y-auto px-6 py-10">
      {/* Velo: oscurece el cuadro y deja un foco de luz detrás del panel. */}
      <div aria-hidden className="absolute inset-0 bg-black/70" />
      <div
        aria-hidden
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            tone === "danger"
              ? "radial-gradient(45% 45% at 50% 45%, color-mix(in oklab, var(--color-danger) 22%, transparent), transparent 70%)"
              : "radial-gradient(45% 45% at 50% 45%, color-mix(in oklab, var(--aura-1) 24%, transparent), transparent 70%)",
        }}
      />
      <div
        role={role}
        className="glass-strong relative flex w-full max-w-md flex-col items-center gap-3 rounded-xl p-8 text-center tv:max-w-2xl tv:p-12"
      >
        {icon && (
          <span
            className={cn(
              "mb-1 grid size-16 place-items-center rounded-full inset-ring tv:size-20 [&_svg]:size-7 tv:[&_svg]:size-9",
              tone === "danger"
                ? "bg-danger/15 text-danger inset-ring-danger/40"
                : "bg-white/10 text-aura-1 inset-ring-white/20",
            )}
          >
            {icon}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

const NEXT_RING = 2 * Math.PI * 20;

function NextCard({
  next,
  seconds,
  paused,
  reduce,
  onDismiss,
}: {
  next: NextUp;
  seconds: number;
  paused: boolean;
  reduce: boolean;
  onDismiss: () => void;
}) {
  const total = NEXT_LEAD - NEXT_AT;
  const progress = clamp(1 - seconds / total, 0, 1);
  const t = useCopy(copy);
  const counting = !paused && seconds > 0;
  return (
    <motion.aside
      aria-label={t.upNext}
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
      transition={{ duration: reduce ? 0.12 : 0.32, ease: [0.05, 0.7, 0.1, 1] }}
      className="glass-strong absolute right-[max(0.75rem,var(--safe-x))] bottom-36 z-40 w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl tv:bottom-52 tv:w-[32rem] desktop:right-[max(2rem,var(--safe-x))]"
    >
      <div className="relative aspect-video bg-surface-2">
        {next.still && (
          <Image src={next.still} alt="" fill sizes="32rem" className="object-cover" />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" />
        <p className="absolute bottom-3 left-4 eyebrow text-aura-1">{t.upNext}</p>
        {/* Cuenta regresiva: un aro que se completa cuando arranca el episodio. */}
        <span
          aria-hidden
          className="absolute right-3 bottom-3 grid size-14 place-items-center rounded-full bg-black/55 backdrop-blur-md tv:size-18 lite:backdrop-blur-none"
        >
          <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90">
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="rgb(255 255 255 / 0.2)"
              strokeWidth="3"
            />
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="var(--aura-1)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={NEXT_RING}
              strokeDashoffset={NEXT_RING * (1 - progress)}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
            />
          </svg>
          {counting ? (
            <span className="relative font-display text-lead font-semibold tabular-nums tv:text-title">
              {seconds}
            </span>
          ) : (
            <Play className="relative ml-0.5 size-5 fill-current tv:size-7" />
          )}
        </span>
      </div>
      <div className="flex flex-col gap-3 p-4 tv:gap-4 tv:p-6">
        <p className="text-caption text-text-secondary tv:text-body">
          {next.label}
          <span className="block truncate font-display text-lead font-semibold text-text-primary tv:text-title">
            {next.name}
          </span>
        </p>
        <div className="flex gap-2">
          <FocusableButton
            focusKey="player:next"
            remember={false}
            onClick={next.onPlay}
            className={cn(
              buttonVariants({ variant: "primary", size: "sm" }),
              "flex-1 rounded-full tv:min-h-14 tv:text-body",
              overlayFocus,
            )}
          >
            <Play aria-hidden className="fill-current" />
            <span>{counting ? t.nextIn(seconds) : t.watchNow}</span>
          </FocusableButton>
          <FocusableButton
            focusKey="player:next-dismiss"
            remember={false}
            onClick={onDismiss}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "rounded-full data-[focused=true]:bg-white data-[focused=true]:text-black tv:min-h-14 tv:text-body",
            )}
          >
            {t.hide}
          </FocusableButton>
        </div>
      </div>
    </motion.aside>
  );
}
