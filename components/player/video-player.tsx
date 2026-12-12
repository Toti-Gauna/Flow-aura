"use client";

import {
  ArrowLeft,
  Captions,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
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
import { FocusableButton, FocusContext, setFocus, useFocusable } from "@/components/tv";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { auraStyle, type AuraPalette } from "@/lib/aura";
import { remoteAction, useDeviceTier } from "@/lib/device";
import { isTextInput } from "@/lib/device/keys";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { formatClock, shortcutAction, type PlayerAction } from "@/lib/player/playback";
import { cn } from "@/lib/utils/cn";

import { Scrubber } from "./scrubber";
import { SettingsPanel, type PanelSection } from "./settings-panel";
import { attachStream, type StreamHandle, type StreamTracks } from "./stream";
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
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

const copy = defineCopy({
  es: {
    audio: "Audio",
    subtitles: "Subtítulos",
    off: "Desactivados",
    quality: "Calidad",
    auto: "Automática",
    speed: "Velocidad",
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
    qualityAndSpeed: "Calidad y velocidad",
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
    audio: "Audio",
    subtitles: "Subtitles",
    off: "Off",
    quality: "Quality",
    auto: "Auto",
    speed: "Speed",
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
    qualityAndSpeed: "Quality and speed",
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

type Panel = "language" | "settings";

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

/**
 * Reproductor de Aura sobre Shaka (HLS/DASH) o el `<video>` nativo: controles propios
 * que se ocultan solos, línea de tiempo con lo descargado, ±10 s, volumen, audio,
 * subtítulos con estilo propio, calidad, velocidad, pantalla completa, PiP, próximo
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
  onExit,
  onProgress,
  onWatchTick,
  onVideoElement,
  overlay,
}: VideoPlayerProps) {
  const tier = useDeviceTier();
  const tv = tier === "tv";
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
  const lastText = useRef<string | null>(null);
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
  const selectText = (id: string | null) => {
    const active = currentTracks.text.find((track) => track.active);
    if (active) lastText.current = active.id;
    stream.current?.selectText(id);
  };
  const toggleCaptions = () => {
    const active = currentTracks.text.find((track) => track.active);
    if (active) selectText(null);
    else selectText(lastText.current ?? currentTracks.text[0]?.id ?? null);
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
        stream.current?.selectAudio(option);
        break;
      case "text":
        selectText(option === "off" ? null : option);
        break;
      case "quality":
        stream.current?.selectQuality(option);
        break;
      case "speed":
        if (videoRef.current) videoRef.current.playbackRate = Number(option);
        break;
    }
  };
  const closePanel = () => {
    setPanel(null);
    if (tv) void setFocus(panel === "language" ? "player:language" : "player:settings");
  };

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

  const languageSections: PanelSection[] = [
    ...(currentTracks.audio.length > 1
      ? [
          {
            id: "audio",
            title: t.audio,
            options: currentTracks.audio,
          },
        ]
      : []),
    ...(currentTracks.text.length > 0
      ? [
          {
            id: "text",
            title: t.subtitles,
            options: [
              {
                id: "off",
                label: t.off,
                active: !currentTracks.text.some((track) => track.active),
              },
              ...currentTracks.text,
            ],
          },
        ]
      : []),
  ];
  const settingsSections: PanelSection[] = [
    ...(currentTracks.quality.length > 1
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
      : []),
    ...(live
      ? []
      : [
          {
            id: "speed",
            title: t.speed,
            options: SPEEDS.map((speed) => ({
              id: String(speed),
              label: speed === 1 ? t.normal : `${formatNumber(locale, speed)}×`,
              active: media.rate === speed,
            })),
          },
        ]),
  ];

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

  return (
    <FocusContext.Provider value={focusKey}>
      <div
        ref={rootRef}
        data-player
        data-controls={hidden ? "hidden" : "visible"}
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

        {/* Tinte del aura y degradés para leer los controles. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 z-20 transition-opacity duration-500 ease-(--ease-standard)",
            hidden && "opacity-0",
          )}
        >
          <div className="absolute inset-x-0 top-0 h-44 bg-linear-to-b from-black/80 via-black/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-80 bg-linear-to-t from-black/80 via-black/40 to-transparent" />
          <div
            className="absolute inset-x-0 bottom-0 h-80 mix-blend-screen"
            style={{
              backgroundImage:
                "radial-gradient(70% 90% at 12% 115%, color-mix(in oklab, var(--aura-1) 34%, transparent), transparent 70%), radial-gradient(55% 80% at 92% 120%, color-mix(in oklab, var(--aura-2) 26%, transparent), transparent 70%)",
            }}
          />
        </div>

        {loading && (
          <div
            role="status"
            aria-label={t.loading}
            className="pointer-events-none absolute inset-0 z-20 grid place-items-center"
          >
            <span className="relative grid size-20 place-items-center">
              <span className="absolute inset-0 rounded-full bg-aura opacity-25 blur-xl" />
              <LoaderCircle aria-hidden className="size-14 animate-spin text-aura-1" />
            </span>
          </div>
        )}

        <AnimatePresence>
          {flash && (
            <motion.div
              key={flash.id}
              aria-hidden
              style={{ x: flash.kind === "play" || flash.kind === "pause" ? "-50%" : 0, y: "-50%" }}
              initial={{ opacity: 0, scale: reduce ? 1 : 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: reduce ? 1 : 1.25 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              onAnimationComplete={() =>
                setFlash((value) => (value?.id === flash.id ? null : value))
              }
              className={cn(
                "pointer-events-none absolute top-1/2 z-20",
                flash.kind === "back" && "left-[18%]",
                flash.kind === "forward" && "right-[18%]",
                (flash.kind === "play" || flash.kind === "pause") && "left-1/2",
              )}
            >
              <span className="glass-subtle flex size-20 flex-col items-center justify-center rounded-full tv:size-28">
                {flash.kind === "play" && <Play className="size-9 fill-current" />}
                {flash.kind === "pause" && <Pause className="size-9 fill-current" />}
                {flash.kind === "back" && <RotateCcw className="size-7" />}
                {flash.kind === "forward" && <RotateCw className="size-7" />}
                {(flash.kind === "back" || flash.kind === "forward") && (
                  <span className="mt-0.5 font-display text-caption font-semibold">
                    {flash.kind === "back" ? "−" : "+"}
                    {SEEK_STEP} s
                  </span>
                )}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Arriba: volver, título y estado. */}
        <header
          className={cn(
            "absolute inset-x-0 top-0 z-30 flex items-start gap-3 px-[max(1rem,var(--safe-x))] pt-[max(1rem,var(--safe-y))] transition-[opacity,transform] duration-300 ease-(--ease-standard) desktop:px-[max(2rem,var(--safe-x))] desktop:pt-6",
            overlay && "sm:pr-[min(27rem,50%)] desktop:pr-[min(27rem,50%)]",
            hidden && "pointer-events-none [transform:translateY(-0.5rem)] opacity-0",
          )}
        >
          <ControlButton label={t.back} focusKey="player:back" onClick={onExit}>
            <ArrowLeft aria-hidden />
          </ControlButton>
          <div className="flex min-w-0 flex-col gap-0.5 pt-1.5">
            <h1 className="truncate font-display text-title font-semibold text-shadow-lg tv:text-headline">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-body text-text-secondary tv:text-lead">{subtitle}</p>
            )}
          </div>
          {live && (
            <Badge variant="live" className="mt-2 ml-auto">
              {t.live}
            </Badge>
          )}
        </header>

        {(mutedByPolicy && media.muted) || resumeVisible || digits ? (
          <div className="absolute top-[max(5.5rem,calc(var(--safe-y)+4.5rem))] left-1/2 z-30 flex [transform:translateX(-50%)] flex-col items-center gap-2 tv:top-[calc(var(--safe-y)+7rem)]">
            {digits && (
              <p
                role="status"
                className="glass-strong rounded-lg px-6 py-3 font-display text-headline font-semibold tabular-nums"
              >
                {t.channel} {digits}
                <span className="animate-pulse text-aura-1">_</span>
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

        {/* Abajo: línea de tiempo (o el canal) y los controles. */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2 px-[max(1rem,var(--safe-x))] pb-[max(1rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-300 ease-(--ease-standard) tv:gap-4 tv:pb-(--safe-y) desktop:px-[max(2rem,var(--safe-x))] desktop:pb-6",
            hidden && "pointer-events-none [transform:translateY(0.5rem)] opacity-0",
          )}
        >
          {/* Barra de control de vidrio: una capa detrás de la línea de tiempo y los botones. */}
          <span
            aria-hidden
            className="glass absolute inset-x-[max(0.25rem,calc(var(--safe-x)-0.75rem))] -top-3 bottom-[max(0.25rem,calc(env(safe-area-inset-bottom)-0.75rem))] -z-10 rounded-xl tv:-top-5 tv:bottom-[calc(var(--safe-y)-1rem)] desktop:inset-x-[max(1.25rem,calc(var(--safe-x)-0.75rem))] desktop:bottom-3"
          />
          {live ? (
            live.info
          ) : (
            <div className="flex items-center gap-3 tv:gap-5">
              <span className="min-w-12 text-caption font-medium text-text-primary tabular-nums tv:text-body">
                {formatClock(media.currentTime)}
              </span>
              <Scrubber
                current={media.currentTime}
                duration={media.duration}
                buffered={media.bufferedEnd}
                step={SEEK_STEP}
                onSeek={(time) => {
                  seekTo(time);
                  poke();
                }}
                onScrubChange={setScrubbing}
              />
              <span className="min-w-12 text-right text-caption text-text-secondary tabular-nums tv:text-body">
                -{formatClock(remaining)}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1 tv:gap-3">
            <ControlButton
              label={media.paused ? t.play : t.pause}
              focusKey="player:toggle"
              size="lg"
              onClick={togglePlay}
            >
              {media.paused ? (
                <Play aria-hidden className="fill-current" />
              ) : (
                <Pause aria-hidden className="fill-current" />
              )}
            </ControlButton>
            {!live && (
              <>
                <ControlButton
                  label={t.rewind(SEEK_STEP)}
                  focusKey="player:back10"
                  className="max-[22.5rem]:hidden"
                  onClick={() => seekBy(-SEEK_STEP)}
                >
                  <RotateCcw aria-hidden />
                </ControlButton>
                <ControlButton
                  label={t.forward(SEEK_STEP)}
                  focusKey="player:forward10"
                  className="max-[22.5rem]:hidden"
                  onClick={() => seekBy(SEEK_STEP)}
                >
                  <RotateCw aria-hidden />
                </ControlButton>
              </>
            )}
            {live && (
              <>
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
              </>
            )}
            {!tv && (
              <div className="group/volume flex items-center">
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
                      className="mx-3 w-22"
                    />
                  </div>
                )}
              </div>
            )}
            <div className="flex-1" />
            {next && !nextVisible && (
              <FocusableButton
                focusKey="player:next-button"
                remember={false}
                onClick={next.onPlay}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "rounded-full text-text-primary data-[focused=true]:bg-white/16 data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1 tv:min-h-12 tv:px-5 tv:text-body",
                )}
              >
                <SkipForward aria-hidden />
                <span className="mobile:sr-only">{t.nextEpisode}</span>
              </FocusableButton>
            )}
            {languageSections.length > 0 && (
              <ControlButton
                label={t.language}
                focusKey="player:language"
                active={panel === "language"}
                onClick={() => setPanel((value) => (value === "language" ? null : "language"))}
              >
                <Captions aria-hidden />
              </ControlButton>
            )}
            {settingsSections.length > 0 && (
              <ControlButton
                label={live ? t.quality : t.qualityAndSpeed}
                focusKey="player:settings"
                active={panel === "settings"}
                onClick={() => setPanel((value) => (value === "settings" ? null : "settings"))}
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

        <AnimatePresence>
          {panel && (
            <SettingsPanel
              key={panel}
              label={panel === "language" ? t.language : t.qualityAndSpeed}
              sections={panel === "language" ? languageSections : settingsSections}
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
          <Overlay>
            <p className="text-caption font-semibold tracking-[0.2em] text-aura-1 uppercase">
              {t.ended}
            </p>
            <p className="font-display text-headline font-semibold text-balance">{title}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <FocusableButton
                focusKey="player:replay"
                remember={false}
                onClick={play}
                className={buttonVariants({ variant: "primary" })}
              >
                <RefreshCw aria-hidden />
                {t.again}
              </FocusableButton>
              <FocusableButton
                focusKey="player:exit"
                remember={false}
                onClick={onExit}
                className={buttonVariants({ variant: "secondary" })}
              >
                <ArrowLeft aria-hidden />
                {t.back}
              </FocusableButton>
            </div>
          </Overlay>
        )}

        {error && (
          <Overlay role="alert">
            <p className="font-display text-title font-semibold">{t.error}</p>
            <p className="max-w-sm text-body text-text-secondary">{t.errorText}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <FocusableButton
                focusKey="player:retry"
                remember={false}
                onClick={() => setAttempt((value) => value + 1)}
                className={buttonVariants({ variant: "primary" })}
              >
                <RefreshCw aria-hidden />
                {t.retry}
              </FocusableButton>
              <FocusableButton
                focusKey="player:error-exit"
                remember={false}
                onClick={onExit}
                className={buttonVariants({ variant: "secondary" })}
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
              className="grid size-24 place-items-center rounded-full bg-aura text-bg shadow-glow-md transition-transform hover:[transform:scale(1.05)] active:[transform:scale(0.95)] data-[focused=true]:[transform:scale(1.1)] tv:size-32"
            >
              <Play aria-hidden className="ml-1 size-10 fill-current tv:size-14" />
            </FocusableButton>
          </div>
        )}
        {overlay?.({ controlsVisible: !hidden })}
      </div>
    </FocusContext.Provider>
  );
}

function ControlButton({
  label,
  focusKey,
  onClick,
  size = "md",
  active = false,
  className,
  children,
}: {
  label: string;
  focusKey: string;
  onClick: () => void;
  size?: "md" | "lg";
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
        "group/ctl relative grid shrink-0 place-items-center rounded-full text-text-primary outline-none",
        "transition-[background-color,transform,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
        size === "lg"
          ? "size-14 tv:size-18 [&_svg]:size-7 tv:[&_svg]:size-9"
          : "size-11 tv:size-15 [&_svg]:size-6 tv:[&_svg]:size-7",
        "hover:bg-white/12 focus-visible:bg-white/14 focus-visible:ring-2 focus-visible:ring-aura-1 active:[transform:scale(0.95)]",
        "data-[focused=true]:[transform:scale(1.1)] data-[focused=true]:bg-white/18 data-[focused=true]:shadow-glow-sm data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1",
        active && "bg-white/14 text-aura-1",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-1/2 mb-2 [transform:translateX(-50%)] rounded-md bg-surface-1/95 px-2 py-1 text-caption font-medium whitespace-nowrap text-text-primary opacity-0 inset-ring inset-ring-white/14 transition-opacity duration-(--duration-fast) group-hover/ctl:opacity-100 group-focus-visible/ctl:opacity-100 tv:hidden mobile:hidden"
      >
        {label}
      </span>
    </FocusableButton>
  );
}

function Overlay({ children, role }: { children: ReactNode; role?: "alert" }) {
  return (
    <div role={role} className="absolute inset-0 z-40 grid place-items-center bg-black/60 px-6">
      <div className="glass-strong flex max-w-xl flex-col items-center gap-3 rounded-xl p-8 text-center">
        {children}
      </div>
    </div>
  );
}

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
  return (
    <motion.aside
      aria-label={t.upNext}
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
      transition={{ duration: reduce ? 0.12 : 0.32, ease: [0.05, 0.7, 0.1, 1] }}
      className="glass-strong absolute right-[max(1rem,var(--safe-x))] bottom-32 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl tv:bottom-44 tv:w-[30rem] desktop:right-[max(2rem,var(--safe-x))]"
    >
      <div className="relative aspect-video bg-surface-2">
        {next.still && (
          <Image src={next.still} alt="" fill sizes="30rem" className="object-cover" />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-bg via-bg/30 to-transparent" />
        <p className="absolute bottom-3 left-4 text-caption font-semibold tracking-[0.18em] text-aura-1 uppercase">
          {t.upNext}
        </p>
      </div>
      <div className="flex flex-col gap-3 p-4 tv:p-5">
        <p className="text-body text-text-secondary tv:text-lead">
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
              "relative flex-1 overflow-hidden rounded-full data-[focused=true]:shadow-glow-md tv:min-h-12 tv:text-body",
            )}
          >
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 bg-white/25 transition-[width] duration-1000 ease-linear"
              style={{ width: `${progress * 100}%` }}
            />
            <Play aria-hidden className="relative fill-current" />
            <span className="relative">
              {paused || seconds <= 0 ? t.watchNow : t.nextIn(seconds)}
            </span>
          </FocusableButton>
          <FocusableButton
            focusKey="player:next-dismiss"
            remember={false}
            onClick={onDismiss}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "rounded-full data-[focused=true]:bg-white/14 tv:min-h-12 tv:text-body",
            )}
          >
            {t.hide}
          </FocusableButton>
        </div>
      </div>
    </motion.aside>
  );
}
