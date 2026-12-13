"use client";

/**
 * MotionStage: la carcasa a pantalla completa de todos los juegos con el sensor de movimiento.
 *
 * ── API (estable: los juegos dependen de estos nombres) ─────────────────────────────────
 *
 *   <MotionStage slug="vuelo" title="Vuelo" tagline="…" howCamera="…" howFallback="…"
 *                hands={2} pauseGesture="none" hud={<MiHud />}>
 *     <MiJuego />            ← ocupa toda la pantalla, debajo del HUD y de los carteles
 *   </MotionStage>
 *
 * Adentro (cualquier hijo, también `hud`):
 * - `useMotionControls()` → `RefObject<MotionControls>` que se actualiza en cada cuadro sin
 *   re-renderizar: `controls.current.steer`, `.pitch`, `.boost`, `.lean`, `.hands[0].x`…
 *   (ver `lib/games/motion/input.ts`). Ya mezcla la cámara con el teclado, el mouse y el toque.
 * - `useMotionGame()` → `MotionGame`:
 *     `phase`    "intro" | "camera" | "calibrating" | "countdown" | "playing" | "paused" | "over"
 *     `playing`  `phase === "playing"` (solo ahí avanza la simulación)
 *     `run`      sube con cada partida nueva: reiniciar el estado del juego cuando cambia
 *     `camera`   se está jugando con la cámara
 *     `reducedMotion`, `muted`, `lite` (dispositivo de capacidad baja: menos efectos)
 *     `setHud({ score, lives, maxLives, time, meter, meterLabel, note })`  HUD estándar;
 *                llamarlo solo cuando cambia un valor (no en todos los cuadros)
 *     `finish({ score, stats })`  termina la partida: guarda el récord y muestra el final
 *     `sound(nombre)`  efecto corto (respeta el silencio)
 *     `cue({ text, light, rgb })`  cartel que salta y destello de luz sobre el juego (los
 *                juegos 3D lo usan para aros, pasadas y choques; los 2D dibujan los suyos)
 * - Un `<Canvas>` de r3f NO hereda el contexto: leer `useMotionGame()` afuera del Canvas y
 *   pasarlo por props a la escena.
 *
 * Qué hace sola: pide la cámara explicando para qué (con reintento y la opción de jugar sin
 * cámara), calibra con la vista del sensor, cuenta 3-2-1, toma las manos mientras se juega
 * (`captureHands`), pausa (Esc, P, el puño quieto si `pauseGesture="fist"`, las manos fuera
 * de cuadro o la pestaña oculta), guarda el récord por juego y ofrece "Jugar de nuevo" y
 * "Salir a Aura". Sin cámara se juega con flechas/WASD + Espacio, mouse o toque.
 *
 * Props: `slug` (clave del récord), `title`, `tagline`, `howCamera`, `howFallback`,
 * `hands` (manos que pide la calibración: 0, 1 o 2; por defecto 2), `face` (seguir la cara
 * para `controls.lean`), `pauseGesture` ("fist" por defecto; "none" si el juego usa el puño),
 * `hud` (HUD propio, encima del juego), `accent` (color del juego), `hideScore`.
 * Para tests: el nodo raíz lleva `data-motion-stage` y `data-phase`; el puntaje, `data-hud-score`.
 */
import {
  Camera,
  Hand,
  Keyboard,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import type { FaceFrame } from "@/components/gestures/face-tracker";
import {
  captureHands,
  emitHandFrame,
  onHandFrame,
  releaseCamera,
  requestCamera,
  setCameraState,
  useCamera,
} from "@/components/gestures/hand-bus";
import {
  HandCameraError,
  startHandCamera,
  type CameraError,
  type HandCamera,
} from "@/components/gestures/hand-camera";
import { SensorView } from "@/components/gestures/sensor-view";
import { useCopy } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusContext, setFocus, useFocusable } from "@/components/tv";
import { setSpatialNavigationActive } from "@/components/tv/spatial";
import { remoteAction, useCapability, useDeviceTier } from "@/lib/device";
import {
  commitBest,
  createControls,
  fallbackKey,
  FallbackInput,
  mixControls,
  MotionInput,
  readBest,
  type FaceInput,
  type MotionControls,
} from "@/lib/games/motion/input";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { isMotionMuted, playSound, setMotionMuted, unlockSound, type MotionSound } from "./sound";

export type MotionPhase =
  "intro" | "camera" | "calibrating" | "countdown" | "playing" | "paused" | "over";

export interface MotionHud {
  score: number;
  lives?: number;
  maxLives?: number;
  /** Segundos (se muestran como m:ss). */
  time?: number;
  /** Barra de 0 a 1 (combustible, nitro, energía). */
  meter?: number;
  meterLabel?: string;
  /** Texto corto bajo el puntaje ("Combo ×4"). */
  note?: string;
}

export interface MotionStat {
  label: string;
  value: string;
}

/** Respuesta de la carcasa a un evento del juego (para escenas que no dibujan en 2D). */
export interface MotionCue {
  /** Cartel corto que salta en el centro ("+150", "¡Finito!"). */
  text?: string;
  /** Destello de luz de pantalla, de 0 a 1 (con movimiento reducido queda casi apagado). */
  light?: number;
  /** Color del destello y del cartel, "r,g,b" (blanco por defecto). */
  rgb?: string;
}

export interface MotionGame {
  phase: MotionPhase;
  playing: boolean;
  run: number;
  camera: boolean;
  muted: boolean;
  reducedMotion: boolean;
  /** Capacidad `lite` del dispositivo: menos partículas y efectos. */
  lite: boolean;
  controls: RefObject<MotionControls>;
  setHud: (hud: Partial<MotionHud>) => void;
  finish: (result: { score: number; stats?: MotionStat[] }) => void;
  sound: (name: MotionSound) => void;
  cue: (cue: MotionCue) => void;
}

export interface MotionStageProps {
  slug: string;
  title: string;
  tagline: string;
  /** Cómo se juega con la cámara y sin ella (una oración cada una). */
  howCamera: string;
  howFallback: string;
  hands?: 0 | 1 | 2;
  face?: boolean;
  pauseGesture?: "fist" | "none";
  hud?: ReactNode;
  accent?: string;
  hideScore?: boolean;
  children: ReactNode;
}

const copy = defineCopy({
  es: {
    kicker: "Sensor de movimiento",
    howWithCamera: "Con la cámara",
    howWithout: "Teclado, mouse o dedo",
    withCamera: "Jugar con la cámara",
    withoutCamera: "Jugar sin cámara",
    exit: "Salir a Aura",
    privacy: "La cámara solo mira tus manos para manejar. La imagen no sale de este dispositivo.",
    loading: "Prendiendo el sensor…",
    loadingText: "La primera vez baja el modelo de manos (unos segundos).",
    errors: {
      denied: {
        title: "Sin permiso para la cámara",
        text: "Habilitá la cámara para este sitio en el navegador y probá de nuevo. También podés jugar con el teclado, el mouse o el dedo.",
      },
      unavailable: {
        title: "No encontramos una cámara",
        text: "Conectá una cámara y probá de nuevo, o jugá con el teclado, el mouse o el dedo.",
      },
      model: {
        title: "No se pudo cargar el sensor",
        text: "Revisá la conexión y probá de nuevo, o jugá con el teclado, el mouse o el dedo.",
      },
    },
    retry: "Probar de nuevo",
    calibrate: [
      "Parate a un metro",
      "Parate a un metro y mostrá una mano",
      "Parate a un metro y mostrá las dos manos",
    ],
    calibrateText: "Cuando el sensor te vea, arrancamos.",
    seen: (count: number, needed: number) =>
      `${count} de ${needed} ${needed === 1 ? "mano" : "manos"}`,
    skipCalibration: "Empezar igual",
    ready: "¡Ya!",
    score: "Puntos",
    best: "Récord",
    lives: (count: number) => (count === 1 ? "1 vida" : `${count} vidas`),
    pause: "Pausa",
    paused: "En pausa",
    pausedLost: "No te veo las manos",
    pausedText: "Mostrá las manos un segundo para seguir, o usá los botones.",
    pausedTextKeys: "Esc o P para seguir.",
    resume: "Seguir",
    restart: "Empezar de nuevo",
    mute: "Silenciar",
    unmute: "Activar sonido",
    over: "Fin de la partida",
    record: "¡Nuevo récord!",
    again: "Jugar de nuevo",
    holdPause: "Pausa",
    you: "Vos",
    noScene: "Este juego necesita 3D",
    noSceneText:
      "Este dispositivo no puede mostrar gráficos 3D (WebGL) en este momento. Probá en otro navegador o dispositivo.",
  },
  en: {
    kicker: "Motion sensor",
    howWithCamera: "With the camera",
    howWithout: "Keyboard, mouse or touch",
    withCamera: "Play with the camera",
    withoutCamera: "Play without camera",
    exit: "Back to Aura",
    privacy: "The camera only watches your hands to steer. The image never leaves this device.",
    loading: "Turning the sensor on…",
    loadingText: "The first time it downloads the hand model (a few seconds).",
    errors: {
      denied: {
        title: "No camera permission",
        text: "Allow the camera for this site in your browser and try again. You can also play with the keyboard, mouse or touch.",
      },
      unavailable: {
        title: "We couldn't find a camera",
        text: "Connect a camera and try again, or play with the keyboard, mouse or touch.",
      },
      model: {
        title: "The sensor couldn't load",
        text: "Check your connection and try again, or play with the keyboard, mouse or touch.",
      },
    },
    retry: "Try again",
    calibrate: [
      "Stand a metre away",
      "Stand a metre away and show one hand",
      "Stand a metre away and show both hands",
    ],
    calibrateText: "We start as soon as the sensor sees you.",
    seen: (count: number, needed: number) =>
      `${count} of ${needed} ${needed === 1 ? "hand" : "hands"}`,
    skipCalibration: "Start anyway",
    ready: "Go!",
    score: "Score",
    best: "Best",
    lives: (count: number) => (count === 1 ? "1 life" : `${count} lives`),
    pause: "Pause",
    paused: "Paused",
    pausedLost: "I can't see your hands",
    pausedText: "Show your hands for a second to continue, or use the buttons.",
    pausedTextKeys: "Esc or P to continue.",
    resume: "Continue",
    restart: "Start over",
    mute: "Mute",
    unmute: "Turn sound on",
    over: "Game over",
    record: "New best!",
    again: "Play again",
    holdPause: "Pause",
    you: "You",
    noScene: "This game needs 3D",
    noSceneText:
      "This device can't show 3D graphics (WebGL) right now. Try another browser or device.",
  },
});

const GameContext = createContext<MotionGame | null>(null);

export function useMotionGame(): MotionGame {
  const game = useContext(GameContext);
  if (!game) throw new Error("useMotionGame: falta <MotionStage>");
  return game;
}

/** Los controles del juego, actualizados en cada cuadro (sin re-render). */
export function useMotionControls(): RefObject<MotionControls> {
  return useMotionGame().controls;
}

/** Estilo de los botones de la carcasa (para HUDs propios que quieran el mismo aspecto). */
export function stageButton(variant: "primary" | "secondary" | "ghost" = "secondary"): string {
  return cn(
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-body font-semibold whitespace-nowrap",
    "transition-[transform,background-color,color,opacity] duration-(--duration-fast) ease-(--ease-standard)",
    "focus-visible:scale-[1.04] active:scale-[0.97] tv:min-h-14 tv:px-8 tv:text-lead",
    variant === "primary" && "bg-white text-black hover:bg-white/90",
    variant === "secondary" && "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/16",
    variant === "ghost" && "text-white/70 hover:bg-white/8 hover:text-white",
  );
}

const MUTE_KEY = "flow-aura:games:muted";
/** Manos quietas y a la vista este tiempo: listo para jugar (ms). */
const CALIBRATION_MS = 1100;
/** Puño quieto este tiempo: pausa (ms). */
const FIST_PAUSE_MS = 1000;
/** Sin manos este tiempo jugando con la cámara: pausa sola (ms). */
const LOST_PAUSE_MS = 2600;
/** Manos a la vista este tiempo en pausa: sigue (ms). */
const RESUME_MS = 1000;
const COUNT_MS = 800;
/** Cuánto queda a la vista el "¡Ya!" al arrancar (ms). */
const GO_MS = 650;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface HudStore {
  get: () => MotionHud;
  set: (hud: Partial<MotionHud>) => void;
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
}

const EMPTY_HUD: MotionHud = { score: 0 };

function createHudStore(): HudStore {
  let value = EMPTY_HUD;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  return {
    get: () => value,
    set: (hud) => {
      value = { ...value, ...hud };
      emit();
    },
    reset: () => {
      value = EMPTY_HUD;
      emit();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const formatTime = (seconds: number) => {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

function StageHud({
  store,
  best,
  hideScore,
  calm,
}: {
  store: HudStore;
  best: number;
  hideScore: boolean;
  calm: boolean;
}) {
  const t = useCopy(copy);
  const hud = useSyncExternalStore(store.subscribe, store.get, () => EMPTY_HUD);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const shown = useRef({ score: 0, note: "" });
  const note = hud.note ?? "";

  // Cada punto que entra hace latir el número; un combo nuevo hace latir su etiqueta.
  useEffect(() => {
    const before = shown.current;
    const gained = hud.score > before.score;
    const changed = note !== "" && note !== before.note;
    shown.current = { score: hud.score, note };
    if (calm) return;
    const options = { duration: 240, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" };
    if (gained) {
      scoreRef.current?.animate?.(
        [{ transform: "scale(1.16)" }, { transform: "scale(1)" }],
        options,
      );
    }
    if (changed) {
      noteRef.current?.animate?.(
        [{ transform: "scale(1.22)" }, { transform: "scale(1)" }],
        options,
      );
    }
  }, [hud.score, note, calm]);

  const low = hud.time !== undefined && hud.time <= 10 && hud.time > 0;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-6 bg-linear-to-b from-black/60 via-black/25 to-transparent px-[max(1.5rem,var(--safe-x))] pt-[max(1.25rem,env(safe-area-inset-top),var(--safe-y))] pb-20">
      {!hideScore && (
        <div className="flex flex-col items-start">
          <span className="text-[0.6875rem] font-semibold tracking-[0.22em] text-white/60 uppercase">
            {t.score}
          </span>
          <span
            ref={scoreRef}
            data-hud-score
            role="status"
            aria-label={`${t.score}: ${hud.score}`}
            className="origin-left font-display text-[clamp(2.25rem,1.5rem+3vw,4rem)] leading-none font-semibold tracking-tight text-white tabular-nums"
          >
            {hud.score.toLocaleString("es-AR")}
          </span>
          {note ? (
            <span
              ref={noteRef}
              data-hud-note
              className="mt-2 inline-flex min-h-7 origin-left items-center rounded-full bg-[color-mix(in_oklab,var(--stage-accent)_22%,rgb(0_0_0/0.45))] px-3 text-caption font-semibold tracking-wide text-white tabular-nums ring-1 ring-[color-mix(in_oklab,var(--stage-accent)_60%,transparent)]"
            >
              {note}
            </span>
          ) : (
            <span className="mt-2 min-h-7 text-caption font-semibold tracking-wide text-(--stage-accent) tabular-nums">
              {best > 0 ? `${t.best} ${best.toLocaleString("es-AR")}` : ""}
            </span>
          )}
        </div>
      )}
      <div className="mr-28 ml-auto flex flex-col items-end gap-2.5">
        {hud.time !== undefined && (
          <span
            className={cn(
              "font-display text-title leading-none font-semibold tabular-nums transition-colors duration-(--duration-base)",
              low ? "text-danger" : "text-white",
            )}
          >
            {formatTime(hud.time)}
          </span>
        )}
        {hud.lives !== undefined && (
          <span
            role="img"
            aria-label={t.lives(hud.lives)}
            data-hud-lives={hud.lives}
            className="flex gap-1.5"
          >
            {Array.from({ length: hud.maxLives ?? Math.max(3, hud.lives) }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-2.5 w-8 rounded-full transition-[background-color,transform] duration-(--duration-base)",
                  i < (hud.lives ?? 0) ? "bg-(--stage-accent)" : "scale-x-75 bg-white/15",
                )}
              />
            ))}
          </span>
        )}
        {hud.meter !== undefined && (
          <span className="flex items-center gap-2.5">
            {hud.meterLabel && (
              <span className="text-[0.6875rem] font-semibold tracking-[0.22em] text-white/60 uppercase">
                {hud.meterLabel}
              </span>
            )}
            <span className="block h-2 w-36 overflow-hidden rounded-full bg-white/15">
              <span
                className={cn(
                  "block h-full origin-left rounded-full",
                  hud.meter < 0.22 ? "bg-danger" : "bg-white",
                )}
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.meter))})` }}
              />
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Panel centrado de los carteles (inicio, calibración, pausa, final): una placa de vidrio
 * oscuro sobre el juego apagado, para que el texto se lea encima de cualquier escena.
 */
function Panel({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="absolute inset-0 flex overflow-y-auto bg-[radial-gradient(ellipse_at_center,rgb(4_6_12/0.78),rgb(4_6_12/0.6)_55%,rgb(4_6_12/0.42))] px-4 py-8 backdrop-blur-[3px] sm:px-6 sm:py-10">
      <div
        className={cn(
          "relative isolate m-auto flex w-full flex-col items-center gap-7 overflow-hidden rounded-[2rem] bg-[rgb(8_10_18/0.72)] px-6 py-9 text-center ring-1 ring-white/12 backdrop-blur-xl sm:px-10 sm:py-11",
          wide ? "max-w-3xl" : "max-w-xl",
        )}
      >
        {/* Luz del color del juego, desde arriba. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-2/3 bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,color-mix(in_oklab,var(--stage-accent)_26%,transparent),transparent)]"
        />
        {children}
      </div>
    </div>
  );
}

const Kicker = ({ children }: { children: ReactNode }) => (
  <p className="text-[0.75rem] font-semibold tracking-[0.32em] text-(--stage-accent) uppercase">
    {children}
  </p>
);

/** Cómo se juega, de una forma: pictograma, etiqueta y una oración. */
function HowTile({ icon: Icon, label, text }: { icon: typeof Hand; label: string; text: string }) {
  return (
    <li className="flex items-start gap-4 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 sm:p-5">
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--stage-accent)_20%,transparent)] text-(--stage-accent) ring-1 ring-[color-mix(in_oklab,var(--stage-accent)_45%,transparent)]"
      >
        <Icon className="size-6" />
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[0.6875rem] font-semibold tracking-[0.2em] text-white/60 uppercase">
          {label}
        </span>
        <span className="text-body text-white/90">{text}</span>
      </span>
    </li>
  );
}

/** Aviso para un juego 3D cuando el dispositivo no puede mostrar WebGL. */
export function MotionSceneNotice() {
  const t = useCopy(copy);
  const router = useRouter();
  return (
    <div
      data-scene="2d"
      className="absolute inset-0 z-10 flex items-center justify-center bg-[radial-gradient(ellipse_at_top,#131a33,#05060a_70%)] px-6"
    >
      <div className="flex max-w-lg flex-col items-center gap-6 text-center">
        <Kicker>{t.kicker}</Kicker>
        <h2 className="font-display text-title font-semibold text-white">{t.noScene}</h2>
        <p className="text-lead text-white/70">{t.noSceneText}</p>
        <FocusableButton
          focusKey="stage:no-scene"
          remember={false}
          onClick={() => router.push("/aura")}
          className={stageButton("primary")}
        >
          {t.exit}
        </FocusableButton>
      </div>
    </div>
  );
}

export function MotionStage({
  slug,
  title,
  tagline,
  howCamera,
  howFallback,
  hands = 2,
  face = false,
  pauseGesture = "fist",
  hud,
  accent = "#00ddb3",
  hideScore = false,
  children,
}: MotionStageProps) {
  const t = useCopy(copy);
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const tv = useDeviceTier() === "tv";
  const lite = useCapability() === "lite";
  const { status } = useCamera();
  const [phase, setPhase] = useState<MotionPhase>("intro");
  const [run, setRun] = useState(0);
  const [count, setCount] = useState(3);
  const [useCam, setUseCam] = useState(false);
  const [error, setError] = useState<CameraError | null>(null);
  const [muted, setMuted] = useState(false);
  const [best, setBest] = useState(0);
  const [result, setResult] = useState<{
    score: number;
    record: boolean;
    stats: MotionStat[];
  } | null>(null);
  const [seen, setSeen] = useState(0);
  const [hold, setHold] = useState(0);
  const [lost, setLost] = useState(false);
  const [go, setGo] = useState(false);

  const controls = useRef<MotionControls>(null as unknown as MotionControls);
  controls.current ??= createControls();
  const input = useRef<MotionInput>(null as unknown as MotionInput);
  input.current ??= new MotionInput();
  const fallback = useRef<FallbackInput>(null as unknown as FallbackInput);
  fallback.current ??= new FallbackInput();
  const [hudStore] = useState(createHudStore);
  const faceFrame = useRef<FaceInput | null>(null);
  const ownCamera = useRef<HandCamera | null>(null);
  const startedCamera = useRef(false);
  const starting = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLSpanElement>(null);
  const live = useRef({ phase, useCam, hands, pauseGesture, face });
  useEffect(() => {
    live.current = { phase, useCam, hands, pauseGesture, face };
  });

  const { ref: boundaryRef, focusKey } = useFocusable<HTMLDivElement>({
    focusKey: `motion-stage:${slug}`,
    focusable: tv,
    isFocusBoundary: true,
    trackChildren: false,
  });

  // Los juegos viven fuera del shell de la app: en TV, la navegación espacial se activa acá.
  useEffect(() => {
    if (!tv) return;
    setSpatialNavigationActive(true);
    return () => setSpatialNavigationActive(false);
  }, [tv]);

  useEffect(() => {
    const store = storage();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- valores del dispositivo, después de hidratar
    setBest(readBest(slug, store));
    const wasMuted = store?.getItem(MUTE_KEY) === "1";
    setMuted(wasMuted);
    setMotionMuted(wasMuted);
  }, [slug]);

  const exit = useCallback(() => router.push("/aura"), [router]);

  const toggleMute = useCallback(() => {
    const next = !isMotionMuted();
    setMotionMuted(next);
    setMuted(next);
    try {
      storage()?.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      // Sin almacenamiento, dura la sesión.
    }
  }, []);

  const begin = useCallback(() => {
    unlockSound();
    hudStore.reset();
    input.current.calibrate();
    fallback.current.releaseAll();
    setResult(null);
    setLost(false);
    setRun((value) => value + 1);
    setCount(3);
    setPhase("countdown");
  }, [hudStore]);

  const stopOwnCamera = useCallback(() => {
    if (ownCamera.current) {
      ownCamera.current.stop();
      ownCamera.current = null;
      setCameraState("off", null);
    } else if (startedCamera.current) {
      releaseCamera();
    }
    startedCamera.current = false;
  }, []);

  const startCamera = useCallback(async () => {
    unlockSound();
    setError(null);
    setUseCam(true);
    setSeen(0);
    setPhase("camera");
    if (starting.current || ownCamera.current) return;
    // Con el control por gestos montado (dentro del shell), la cámara es la suya.
    if (requestCamera()) {
      startedCamera.current = true;
      return;
    }
    starting.current = true;
    setCameraState("loading", null);
    try {
      const video = document.createElement("video");
      const camera = await startHandCamera(video, emitHandFrame);
      if (!rootRef.current) {
        camera.stop();
        setCameraState("off", null);
        return;
      }
      ownCamera.current = camera;
      setCameraState("on", camera.stream);
    } catch (cause) {
      console.warn("Juego: la cámara no arrancó", cause);
      setCameraState("off", null);
      setError(cause instanceof HandCameraError ? cause.reason : "unavailable");
    } finally {
      starting.current = false;
    }
  }, []);

  const playWithoutCamera = useCallback(() => {
    setUseCam(false);
    setError(null);
    stopOwnCamera();
    begin();
  }, [begin, stopOwnCamera]);

  useEffect(() => () => stopOwnCamera(), [stopOwnCamera]);

  // La cámara quedó prendida: a calibrar.
  useEffect(() => {
    if (phase === "camera" && status === "on" && !error) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacciona al estado de la cámara
      setPhase("calibrating");
    }
  }, [phase, status, error]);

  // Cuadros de la cámara → controles.
  useEffect(
    () =>
      onHandFrame((frame) => {
        input.current.update(frame, live.current.face ? faceFrame.current : undefined);
      }),
    [],
  );

  const onFace = useCallback((frame: FaceFrame) => {
    faceFrame.current = frame;
  }, []);

  // Mientras se juega, las manos son del juego (no navegan la app).
  const engaged = phase === "countdown" || phase === "playing";
  useEffect(() => {
    if (!engaged) return;
    return captureHands();
  }, [engaged]);

  // Cuenta regresiva.
  useEffect(() => {
    if (phase !== "countdown") return;
    playSound("tick");
    const timer = window.setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else {
        playSound("go");
        setGo(true);
        setPhase("playing");
      }
    }, COUNT_MS);
    return () => window.clearTimeout(timer);
  }, [phase, count]);

  // El "¡Ya!" se apaga solo.
  useEffect(() => {
    if (!go) return;
    const timer = window.setTimeout(() => setGo(false), GO_MS);
    return () => window.clearTimeout(timer);
  }, [go]);

  const pause = useCallback((reason: "user" | "lost" = "user") => {
    if (live.current.phase !== "playing") return;
    fallback.current.releaseAll();
    setLost(reason === "lost");
    setHold(0);
    setPhase("paused");
  }, []);

  const resume = useCallback(() => {
    if (live.current.phase !== "paused") return;
    unlockSound();
    setHold(0);
    setPhase("playing");
  }, []);

  // El bucle de la carcasa: controles en cada cuadro, calibración, pausa por gesto.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let seenFor = 0;
    let fistFor = 0;
    let lostFor = 0;
    let resumeFor = 0;
    let shownSeen = -1;
    let shownHold = -1;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const state = live.current;
      const camera = input.current.tick(now);
      const keys = fallback.current.step(dt, now);
      const c = mixControls(camera, keys, controls.current);
      const needed = Math.max(1, state.hands);

      if (state.phase === "calibrating") {
        const ok = state.hands === 0 || camera.present >= needed;
        seenFor = ok ? seenFor + dt * 1000 : 0;
        if (camera.present !== shownSeen) {
          shownSeen = camera.present;
          setSeen(camera.present);
        }
        const progress = Math.round(Math.min(1, seenFor / CALIBRATION_MS) * 20) / 20;
        if (progress !== shownHold) {
          shownHold = progress;
          setHold(progress);
        }
        if (seenFor >= CALIBRATION_MS) {
          seenFor = 0;
          shownHold = -1;
          begin();
        }
      } else if (state.phase === "playing" && state.useCam) {
        const still = c.hands[0].speed < 0.35 && c.hands[1].speed < 0.35;
        fistFor = state.pauseGesture === "fist" && camera.fists && still ? fistFor + dt * 1000 : 0;
        lostFor = camera.present === 0 && !fallback.current.active ? lostFor + dt * 1000 : 0;
        const progress = Math.round(Math.min(1, fistFor / FIST_PAUSE_MS) * 20) / 20;
        if (progress !== shownHold) {
          shownHold = progress;
          setHold(progress);
        }
        if (fistFor >= FIST_PAUSE_MS) {
          fistFor = 0;
          pause("user");
        } else if (lostFor >= LOST_PAUSE_MS) {
          lostFor = 0;
          pause("lost");
        }
      } else if (state.phase === "paused" && state.useCam) {
        const ok = camera.present >= needed && !camera.fists;
        resumeFor = ok ? resumeFor + dt * 1000 : 0;
        const progress = Math.round(Math.min(1, resumeFor / RESUME_MS) * 20) / 20;
        if (progress !== shownHold) {
          shownHold = progress;
          setHold(progress);
        }
        if (resumeFor >= RESUME_MS) {
          resumeFor = 0;
          resume();
        }
      } else {
        seenFor = fistFor = lostFor = resumeFor = 0;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [begin, pause, resume]);

  // Teclado: manejo, pausa, silencio y Back.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const now = live.current.phase;
      const key = fallbackKey(event.key);
      if (now === "playing" && key) {
        event.preventDefault();
        fallback.current.key(key, true);
        return;
      }
      if (event.key === "m" || event.key === "M") {
        toggleMute();
        return;
      }
      const back = remoteAction(event) === "back";
      if (event.key === "p" || event.key === "P" || event.key === "Escape" || back) {
        if (now === "playing") {
          event.preventDefault();
          pause("user");
        } else if (now === "paused" && (event.key !== "Backspace" || !back)) {
          event.preventDefault();
          resume();
        } else if (back && event.key !== "p" && event.key !== "P") {
          event.preventDefault();
          exit();
        }
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = fallbackKey(event.key);
      if (key) fallback.current.key(key, false);
    };
    const onHide = () => {
      if (document.hidden) pause("user");
    };
    const onBlur = () => fallback.current.releaseAll();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [exit, pause, resume, toggleMute]);

  // Puntero (mouse o dedo): una "mano" y, apretado, el volante.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onButton = (event: PointerEvent) =>
      event.target instanceof Element && event.target.closest("button, a") !== null;
    const move = (event: PointerEvent, down: boolean) => {
      if (live.current.phase !== "playing") return;
      const rect = root.getBoundingClientRect();
      fallback.current.pointer(
        (event.clientX - rect.left) / Math.max(1, rect.width),
        (event.clientY - rect.top) / Math.max(1, rect.height),
        down,
      );
    };
    const onDown = (event: PointerEvent) => {
      if (onButton(event)) return;
      move(event, true);
    };
    const onMove = (event: PointerEvent) => move(event, event.buttons > 0 && !onButton(event));
    const onUp = (event: PointerEvent) => {
      if (event.pointerType === "mouse") move(event, false);
      else fallback.current.pointer(null);
    };
    const onLeave = () => fallback.current.pointer(null);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onLeave);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onLeave);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  // En TV el foco entra al botón principal de cada cartel.
  useEffect(() => {
    if (!tv) return;
    const target =
      phase === "intro"
        ? "stage:camera"
        : phase === "camera"
          ? error
            ? "stage:retry"
            : null
          : phase === "calibrating"
            ? "stage:skip"
            : phase === "paused"
              ? "stage:resume"
              : phase === "over"
                ? "stage:again"
                : null;
    if (target) void setFocus(target);
  }, [tv, phase, error]);

  const finish = useCallback(
    ({ score, stats = [] }: { score: number; stats?: MotionStat[] }) => {
      if (live.current.phase !== "playing") return;
      const committed = commitBest(slug, score, storage());
      setBest(committed.best);
      setResult({ score: Math.max(0, Math.floor(score)), record: committed.record, stats });
      fallback.current.releaseAll();
      playSound(committed.record ? "record" : "over");
      setPhase("over");
    },
    [slug],
  );

  const cue = useCallback(
    ({ text, light = 0, rgb = "255,255,255" }: MotionCue) => {
      const amount = reducedMotion ? Math.min(0.05, light) : Math.min(1, light);
      const lamp = lightRef.current;
      if (lamp && amount > 0.004) {
        lamp.style.backgroundImage = `radial-gradient(ellipse at center, rgb(${rgb} / 0.35), rgb(${rgb}))`;
        lamp.animate?.([{ opacity: amount }, { opacity: 0 }], {
          duration: 420,
          easing: "ease-out",
        });
      }
      const label = cueRef.current;
      if (label && text) {
        label.textContent = text;
        label.style.color = `rgb(${rgb})`;
        label.animate?.(
          reducedMotion
            ? [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
            : [
                { opacity: 0, transform: "translateY(0.4em) scale(0.6)" },
                { opacity: 1, transform: "translateY(0) scale(1.15)", offset: 0.18 },
                { opacity: 1, transform: "translateY(-0.1em) scale(1)", offset: 0.6 },
                { opacity: 0, transform: "translateY(-0.7em) scale(1)" },
              ],
          { duration: 900, easing: "ease-out" },
        );
      }
    },
    [reducedMotion],
  );

  const game = useMemo<MotionGame>(
    () => ({
      phase,
      playing: phase === "playing",
      run,
      camera: useCam && status === "on",
      muted,
      reducedMotion,
      lite,
      controls,
      setHud: (next) => hudStore.set(next),
      finish,
      sound: playSound,
      cue,
    }),
    [phase, run, useCam, status, muted, reducedMotion, lite, finish, hudStore, cue],
  );

  const cameraOn = useCam && status === "on";
  const inGame = phase === "countdown" || phase === "playing" || phase === "paused";
  const style = { "--stage-accent": accent } as CSSProperties;
  const needed = Math.max(1, hands);

  return (
    <GameContext.Provider value={game}>
      <div
        ref={rootRef}
        data-motion-stage={slug}
        data-phase={phase}
        data-gesture-ui
        style={style}
        className="fixed inset-0 z-[120] touch-none overflow-hidden bg-[#05060a] text-text-primary select-none"
      >
        <div className="absolute inset-0">{children}</div>
        {/* Luz y cartel de `game.cue()`: quietos y transparentes hasta que el juego los pide. */}
        <div
          ref={lightRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 mix-blend-screen"
        />
        <span
          ref={cueRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[24%] text-center font-display text-[clamp(2.5rem,9vmin,6rem)] leading-none font-bold tabular-nums opacity-0 [-webkit-text-stroke:0.06em_rgb(6_8_16/0.55)] [paint-order:stroke_fill]"
        />

        <FocusContext.Provider value={focusKey}>
          <div ref={boundaryRef} className="absolute inset-0">
            <main id="main" className="contents">
              <h1 className="sr-only">{title}</h1>

              {inGame && (
                <>
                  <StageHud
                    store={hudStore}
                    best={best}
                    hideScore={hideScore}
                    calm={reducedMotion}
                  />
                  {hud}
                  <div className="absolute top-[max(1.25rem,env(safe-area-inset-top),var(--safe-y))] right-[max(1.5rem,var(--safe-x))] flex gap-2">
                    <FocusableButton
                      remember={false}
                      aria-label={muted ? t.unmute : t.mute}
                      aria-pressed={muted}
                      onClick={toggleMute}
                      className="grid size-11 place-items-center rounded-full bg-black/40 text-white/80 ring-1 ring-white/15 backdrop-blur-md hover:bg-white/15 hover:text-white"
                    >
                      {muted ? (
                        <VolumeX aria-hidden className="size-5" />
                      ) : (
                        <Volume2 aria-hidden className="size-5" />
                      )}
                    </FocusableButton>
                    <FocusableButton
                      remember={false}
                      aria-label={phase === "paused" ? t.resume : t.pause}
                      onClick={() => (phase === "paused" ? resume() : pause("user"))}
                      className="grid size-11 place-items-center rounded-full bg-black/40 text-white/80 ring-1 ring-white/15 backdrop-blur-md hover:bg-white/15 hover:text-white"
                    >
                      {phase === "paused" ? (
                        <Play aria-hidden className="size-5" />
                      ) : (
                        <Pause aria-hidden className="size-5" />
                      )}
                    </FocusableButton>
                  </div>
                </>
              )}

              {/* La persona como la ve el sensor, chiquita, mientras juega. */}
              {cameraOn && inGame && (
                <figure className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom),var(--safe-y))] left-[max(1.5rem,var(--safe-x))] m-0 flex w-[clamp(7rem,18vmin,13rem)] flex-col gap-1.5">
                  <SensorView
                    hud={false}
                    face={face}
                    onFace={onFace}
                    className="aspect-[4/3] w-full overflow-hidden rounded-2xl ring-1 ring-white/20"
                  />
                  <figcaption className="text-[0.625rem] font-semibold tracking-[0.2em] text-white/60 uppercase">
                    {t.you}
                  </figcaption>
                </figure>
              )}

              {phase === "playing" && hold > 0 && (
                <div
                  role="status"
                  className="absolute top-24 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2"
                >
                  <span className="text-caption font-semibold tracking-[0.2em] text-white/80 uppercase">
                    {t.holdPause}
                  </span>
                  <span className="block h-1 w-28 overflow-hidden rounded-full bg-white/20">
                    <span
                      className="block h-full origin-left bg-white"
                      style={{ transform: `scaleX(${hold})` }}
                    />
                  </span>
                </div>
              )}

              {phase === "intro" && (
                <Panel wide>
                  <header className="flex flex-col items-center gap-4">
                    <Kicker>{t.kicker}</Kicker>
                    <p
                      aria-hidden
                      className="font-display text-[clamp(3.25rem,2rem+7vw,7.5rem)] leading-[0.95] font-semibold tracking-tight text-white"
                    >
                      {title}
                    </p>
                    <p className="max-w-xl text-lead text-white/75">{tagline}</p>
                  </header>
                  <ul className="grid w-full gap-3 text-left sm:grid-cols-2">
                    <HowTile icon={Hand} label={t.howWithCamera} text={howCamera} />
                    <HowTile icon={Keyboard} label={t.howWithout} text={howFallback} />
                  </ul>
                  <div className="flex flex-wrap justify-center gap-3">
                    <FocusableButton
                      focusKey="stage:camera"
                      remember={false}
                      onClick={() => void startCamera()}
                      className={cn(stageButton("primary"), "min-h-14 px-8 text-lead")}
                    >
                      <Camera aria-hidden className="size-5" />
                      {t.withCamera}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:keys"
                      remember={false}
                      onClick={playWithoutCamera}
                      className={cn(stageButton("secondary"), "min-h-14 px-8 text-lead")}
                    >
                      <Play aria-hidden className="size-5 fill-current" />
                      {t.withoutCamera}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:exit"
                      remember={false}
                      onClick={exit}
                      className={cn(stageButton("ghost"), "min-h-14")}
                    >
                      {t.exit}
                    </FocusableButton>
                  </div>
                  <p className="max-w-md text-caption text-white/60">
                    {t.privacy}
                    {best > 0 && (
                      <span className="mt-2 block font-semibold text-white/70 tabular-nums">
                        {t.best} {best.toLocaleString("es-AR")}
                      </span>
                    )}
                  </p>
                </Panel>
              )}

              {phase === "camera" && !error && (
                <Panel>
                  <LoaderCircle
                    aria-hidden
                    className={cn(
                      "size-10 text-(--stage-accent)",
                      !reducedMotion && "animate-spin",
                    )}
                  />
                  <div role="status" className="flex flex-col gap-2">
                    <p className="font-display text-title font-semibold text-white">{t.loading}</p>
                    <p className="text-body text-white/65">{t.loadingText}</p>
                  </div>
                  <FocusableButton
                    focusKey="stage:keys"
                    remember={false}
                    onClick={playWithoutCamera}
                    className={stageButton("secondary")}
                  >
                    {t.withoutCamera}
                  </FocusableButton>
                </Panel>
              )}

              {phase === "camera" && error && (
                <Panel>
                  <div role="alert" className="flex flex-col gap-3">
                    <Kicker>{t.kicker}</Kicker>
                    <p className="font-display text-title font-semibold text-white">
                      {t.errors[error].title}
                    </p>
                    <p className="text-body text-white/70">{t.errors[error].text}</p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    <FocusableButton
                      focusKey="stage:retry"
                      remember={false}
                      onClick={() => void startCamera()}
                      className={stageButton("primary")}
                    >
                      {t.retry}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:keys"
                      remember={false}
                      onClick={playWithoutCamera}
                      className={stageButton("secondary")}
                    >
                      {t.withoutCamera}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:exit"
                      remember={false}
                      onClick={exit}
                      className={stageButton("ghost")}
                    >
                      {t.exit}
                    </FocusableButton>
                  </div>
                </Panel>
              )}

              {phase === "calibrating" && (
                <Panel wide>
                  <div className="flex flex-col gap-2">
                    <Kicker>{t.kicker}</Kicker>
                    <p className="font-display text-title font-semibold text-white">
                      {t.calibrate[hands]}
                    </p>
                    <p className="text-body text-white/65">{t.calibrateText}</p>
                  </div>
                  <SensorView
                    face={face}
                    onFace={onFace}
                    className="aspect-[4/3] w-[min(100%,34rem)] overflow-hidden rounded-3xl ring-1 ring-white/20"
                  />
                  <div role="status" className="flex flex-col items-center gap-2.5">
                    {hands > 0 && (
                      <span className="text-caption font-semibold tracking-[0.18em] text-white/75 uppercase tabular-nums">
                        {t.seen(Math.min(seen, needed), needed)}
                      </span>
                    )}
                    <span className="block h-1.5 w-56 overflow-hidden rounded-full bg-white/15">
                      <span
                        className="block h-full origin-left rounded-full bg-(--stage-accent)"
                        style={{ transform: `scaleX(${hold})` }}
                      />
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    <FocusableButton
                      focusKey="stage:skip"
                      remember={false}
                      onClick={begin}
                      className={stageButton("secondary")}
                    >
                      {t.skipCalibration}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:keys"
                      remember={false}
                      onClick={playWithoutCamera}
                      className={stageButton("ghost")}
                    >
                      {t.withoutCamera}
                    </FocusableButton>
                  </div>
                </Panel>
              )}

              {phase === "countdown" && (
                <div
                  role="status"
                  aria-live="assertive"
                  className="pointer-events-none absolute inset-0 grid place-items-center"
                >
                  <span className="relative grid size-[clamp(11rem,46vmin,26rem)] place-items-center">
                    {/* Luz detrás del número y un aro que se cierra con cada segundo. */}
                    <span
                      aria-hidden
                      className="absolute inset-[-35%] bg-[radial-gradient(circle,color-mix(in_oklab,var(--stage-accent)_38%,transparent),transparent_62%)]"
                    />
                    <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
                      <circle
                        cx="50"
                        cy="50"
                        r="46"
                        fill="rgb(4 6 12 / 0.45)"
                        stroke="rgb(255 255 255 / 0.16)"
                        strokeWidth="2.5"
                      />
                      <motion.circle
                        key={count}
                        cx="50"
                        cy="50"
                        r="46"
                        fill="none"
                        stroke="var(--stage-accent)"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        pathLength={1}
                        strokeDasharray="1 1"
                        initial={{ strokeDashoffset: reducedMotion ? 0 : 1 }}
                        animate={{ strokeDashoffset: 0 }}
                        transition={{ duration: COUNT_MS / 1000, ease: "linear" }}
                      />
                    </svg>
                    <motion.span
                      key={count}
                      data-countdown={count}
                      initial={reducedMotion ? false : { scale: 1.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.35, ease: [0.05, 0.7, 0.1, 1] }}
                      className="relative font-display text-[clamp(7rem,30vmin,18rem)] leading-none font-semibold text-white tabular-nums"
                    >
                      {count}
                    </motion.span>
                  </span>
                </div>
              )}

              {phase === "playing" && go && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 grid place-items-center"
                >
                  <motion.span
                    initial={reducedMotion ? { opacity: 1 } : { scale: 0.6, opacity: 0 }}
                    animate={
                      reducedMotion
                        ? { opacity: [1, 1, 0] }
                        : { scale: [0.6, 1.08, 1.3], opacity: [0, 1, 0] }
                    }
                    transition={{ duration: GO_MS / 1000, times: [0, 0.3, 1], ease: "easeOut" }}
                    className="font-display text-[clamp(5rem,22vmin,13rem)] leading-none font-semibold text-(--stage-accent)"
                  >
                    {t.ready}
                  </motion.span>
                </div>
              )}

              {phase === "paused" && (
                <Panel>
                  <div role="status" className="flex flex-col gap-3">
                    <Kicker>{title}</Kicker>
                    <p className="font-display text-headline font-semibold text-white">
                      {lost ? t.pausedLost : t.paused}
                    </p>
                    <p className="text-body text-white/65">
                      {cameraOn ? t.pausedText : t.pausedTextKeys}
                    </p>
                    {cameraOn && (
                      <span className="mx-auto mt-1 block h-1.5 w-40 overflow-hidden rounded-full bg-white/15">
                        <span
                          className="block h-full origin-left rounded-full bg-(--stage-accent)"
                          style={{ transform: `scaleX(${hold})` }}
                        />
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    <FocusableButton
                      focusKey="stage:resume"
                      remember={false}
                      onClick={resume}
                      className={stageButton("primary")}
                    >
                      <Play aria-hidden className="size-5" />
                      {t.resume}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:again"
                      remember={false}
                      onClick={begin}
                      className={stageButton("secondary")}
                    >
                      {t.restart}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:exit"
                      remember={false}
                      onClick={exit}
                      className={stageButton("ghost")}
                    >
                      {t.exit}
                    </FocusableButton>
                  </div>
                </Panel>
              )}

              {phase === "over" && result && (
                <Panel>
                  <div role="status" className="flex flex-col items-center gap-3">
                    {result.record ? (
                      <motion.p
                        initial={reducedMotion ? false : { scale: 0.7, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: [0.2, 1.4, 0.4, 1] }}
                        className="inline-flex min-h-9 items-center gap-2 rounded-full bg-(--stage-accent) px-4 text-[0.75rem] font-bold tracking-[0.2em] text-black uppercase"
                      >
                        <Trophy aria-hidden className="size-4" />
                        {t.record}
                      </motion.p>
                    ) : (
                      <Kicker>{t.over}</Kicker>
                    )}
                    <motion.p
                      data-final-score
                      initial={reducedMotion ? false : { scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.4, ease: [0.05, 0.7, 0.1, 1] }}
                      className="font-display text-[clamp(4rem,2.5rem+8vw,8.5rem)] leading-none font-semibold tracking-tight text-white tabular-nums"
                    >
                      {result.score.toLocaleString("es-AR")}
                    </motion.p>
                    <p className="text-body font-semibold text-white/65 tabular-nums">
                      {t.best} {best.toLocaleString("es-AR")}
                    </p>
                  </div>
                  {result.stats.length > 0 && (
                    <dl className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))]">
                      {result.stats.map((stat) => (
                        <div
                          key={stat.label}
                          className="flex flex-col gap-1.5 rounded-2xl bg-white/[0.06] px-3 py-4 ring-1 ring-white/10"
                        >
                          <dt className="text-[0.625rem] font-semibold tracking-[0.18em] text-white/60 uppercase">
                            {stat.label}
                          </dt>
                          <dd className="font-display text-title leading-none font-semibold text-white tabular-nums">
                            {stat.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <div className="flex flex-wrap justify-center gap-3">
                    <FocusableButton
                      focusKey="stage:again"
                      remember={false}
                      onClick={begin}
                      className={cn(stageButton("primary"), "min-h-14 px-8 text-lead")}
                    >
                      <RotateCcw aria-hidden className="size-5" />
                      {t.again}
                    </FocusableButton>
                    <FocusableButton
                      focusKey="stage:exit"
                      remember={false}
                      onClick={exit}
                      className={cn(stageButton("ghost"), "min-h-14")}
                    >
                      {t.exit}
                    </FocusableButton>
                  </div>
                </Panel>
              )}
            </main>
          </div>
        </FocusContext.Provider>
      </div>
    </GameContext.Provider>
  );
}
