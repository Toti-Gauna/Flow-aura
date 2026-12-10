"use client";

import {
  Camera,
  Gamepad2,
  Hand,
  Loader2,
  MousePointer2,
  ScanLine,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname, useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { activeSection, NAV_ITEMS } from "@/components/navigation/nav-items";
import { SegmentedControl, useToast } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import {
  CalibrationSession,
  DEFAULT_THRESHOLDS,
  GestureTracker,
  handSize,
  loadCalibration,
  loadGesturePrefs,
  PointerTracker,
  saveCalibration,
  saveGesturePrefs,
  setGestureMode,
  useGesturePrefs,
  type CalibrationView,
  type GestureEvent,
  type GestureMode,
  type GestureView,
  type HandLandmarks,
  type Pose,
  type SwipeThresholds,
} from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

import { gestureCopy, stageLabel } from "./copy";
import {
  clearGestureFocus,
  clickAt,
  goBack,
  hoverAt,
  moveFocus,
  scrollAt,
  selectFocused,
} from "./gesture-actions";
import { GestureTutorial, placeGhosts } from "./gesture-tutorial";
import { GestureWelcome } from "./gesture-welcome";
import { HandGlyph, HoldRing } from "./hand-art";
import { emitHandFrame, registerCameraController, setCameraState, useCamera } from "./hand-bus";
import {
  HandCameraError,
  startHandCamera,
  type HandCamera,
  type HandCameraStage,
} from "./hand-camera";
import { drawHands } from "./hand-overlay";

type Status = "off" | "loading" | "on";

const ARROW = { up: "↑", down: "↓", left: "←", right: "→" } as const;

/** Velocidad máxima con la que la inclinación desplaza la página en el modo puntero (px/s). */
const SCROLL_SPEED = 1400;

const copy = defineCopy({
  es: {
    move: "Mover",
    click: "Clic",
    select: "Seleccionar",
    back: "Volver",
    next: "Sección siguiente →",
    previous: "← Sección anterior",
    errors: {
      denied: {
        title: "Sin permiso para la cámara",
        text: "Habilitá la cámara para este sitio en el navegador y probá de nuevo.",
      },
      model: {
        title: "No se pudo cargar el modelo de manos",
        text: "Revisá la conexión y probá de nuevo. Hace falta un navegador actualizado (en iPhone, iOS 16.4 o más).",
      },
      unavailable: {
        title: "No hay una cámara disponible",
        text: "Probá de nuevo en un rato o desde otro dispositivo.",
      },
    },
    panel: "Control por gestos",
    noHands: "Sin manos",
    twoHands: "2 manos · ",
    modeLabel: "Cómo usar las manos",
    focus: "Foco",
    pointer: "Puntero",
    viewLabel: "Qué mostrar en el panel",
    camera: "Cámara + mano",
    hand: "Solo la mano",
    tutorial: "Tutorial",
    play: "Jugar",
    off: "Apagar gestos",
    on: "Gestos",
  },
  en: {
    move: "Move",
    click: "Click",
    select: "Select",
    back: "Back",
    next: "Next section →",
    previous: "← Previous section",
    errors: {
      denied: {
        title: "No camera permission",
        text: "Allow the camera for this site in your browser and try again.",
      },
      model: {
        title: "Couldn't load the hand model",
        text: "Check your connection and try again. You need an up-to-date browser (iOS 16.4 or later on iPhone).",
      },
      unavailable: {
        title: "No camera available",
        text: "Try again in a while or from another device.",
      },
    },
    panel: "Gesture control",
    noHands: "No hands",
    twoHands: "2 hands · ",
    modeLabel: "How to use your hands",
    focus: "Focus",
    pointer: "Pointer",
    viewLabel: "What the panel shows",
    camera: "Camera + hand",
    hand: "Hand only",
    tutorial: "Tutorial",
    play: "Play",
    off: "Turn off gestures",
    on: "Gestures",
  },
});

function describe(event: GestureEvent, mode: GestureMode, locale: Locale): string {
  const t = copy[locale];
  switch (event.type) {
    case "move":
      return `${ARROW[event.direction]} ${t.move}`;
    case "select":
      return mode === "pointer" ? t.click : t.select;
    case "back":
      return t.back;
    case "section":
      return event.direction === "next" ? t.next : t.previous;
  }
}

/** La mano que manda: la más cercana a la cámara (la más grande en la imagen). */
function primaryHand(hands: readonly HandLandmarks[]): HandLandmarks | undefined {
  let best: HandLandmarks | undefined;
  let size = 0;
  for (const hand of hands) {
    const next = handSize(hand);
    if (next > size) {
      size = next;
      best = hand;
    }
  }
  return best;
}

interface PanelState {
  hands: number;
  pose: Pose;
  hold: number;
}

/**
 * Control por gestos: un botón prende la cámara y el modelo de manos; un panel muestra la
 * imagen de la cámara con el esqueleto de las manos encima (o solo el dibujo, a elección),
 * la pose y el último gesto. Dos modos: `foco` (los gestos mueven el foco de un elemento al
 * otro, también en mobile y desktop) y `puntero` (la mano mueve un cursor, la pinza hace
 * clic e inclinar la mano desplaza la página). La primera vez abre la bienvenida a pantalla
 * completa ("así te ve la cámara"); las instrucciones son el tutorial, que además calibra.
 * `?gestures=1` lo prende al entrar. Otras vistas (el sandbox) usan la misma cámara por
 * hand-bus.
 */
export function GestureControl() {
  const tv = useDeviceTier() === "tv";
  const reducedMotion = usePrefersReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const locale = useLocale();
  const t = copy[locale];
  const g = gestureCopy[locale];
  // El aviso de error sale de un callback que no debe cambiar con el idioma (lo usa el bus).
  const localeRef = useRef(locale);
  const prefs = useGesturePrefs();
  const { captured } = useCamera();
  const [status, setStatus] = useState<Status>("off");
  const [stage, setStage] = useState<HandCameraStage>({ stage: "camera" });
  const [pose, setPose] = useState<PanelState>({ hands: 0, pose: "none", hold: 0 });
  const [tutorial, setTutorial] = useState<CalibrationView | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [calibrated, setCalibrated] = useState<SwipeThresholds | null>(null);
  const session = useRef<CalibrationSession | null>(null);
  const [last, setLast] = useState<{ id: number; event: GestureEvent; mode: GestureMode } | null>(
    null,
  );
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const camera = useRef<HandCamera | null>(null);
  // Encendido pedido y carga en curso: apagar durante la carga cancela el arranque.
  const wanted = useRef(false);
  const starting = useRef(false);
  const tracker = useRef(new GestureTracker({ mode: loadGesturePrefs().mode }));
  const pointer = useRef(new PointerTracker());
  /** Dónde está el puntero (px), si la mano está a la vista en el modo puntero. */
  const cursor = useRef<{ x: number; y: number } | null>(null);
  // Lo que cambia con cada render, leído desde el bucle de la cámara sin reiniciarlo.
  const live = useRef({ tv, reducedMotion, pathname, router, mode: prefs.mode, captured });
  useEffect(() => {
    live.current = { tv, reducedMotion, pathname, router, mode: prefs.mode, captured };
  });

  useEffect(() => {
    tracker.current.setMode(prefs.mode);
    if (prefs.mode === "focus") hideCursor(cursorRef.current, cursor);
    clearGestureFocus();
  }, [prefs.mode]);

  // Una vista tomó las manos (el sandbox): nada de foco ni puntero mientras tanto.
  useEffect(() => {
    if (!captured) return;
    tracker.current.reset();
    hideCursor(cursorRef.current, cursor);
    clearGestureFocus();
  }, [captured]);

  const apply = useCallback((event: GestureEvent) => {
    const { tv: onTv, reducedMotion: still, pathname: path, router: nav, mode } = live.current;
    if (event.type === "move") moveFocus(event.direction, onTv, !still);
    else if (event.type === "select") {
      const at = cursor.current;
      if (mode === "pointer") {
        if (at) clickAt(at.x, at.y);
      } else selectFocused();
    } else if (event.type === "back") goBack(() => nav.back());
    else {
      const current = NAV_ITEMS.findIndex((item) => item.href === activeSection(path));
      const step = event.direction === "next" ? 1 : -1;
      const next = NAV_ITEMS[(Math.max(current, 0) + step + NAV_ITEMS.length) % NAV_ITEMS.length];
      if (next) nav.push(next.href);
    }
    setLast((prev) => ({ id: (prev?.id ?? 0) + 1, event, mode }));
  }, []);

  /** Guarda la calibración (completa o hasta donde se llegó) y la aplica. */
  const commitCalibration = useCallback((current: CalibrationSession) => {
    const thresholds = current.result;
    saveCalibration(thresholds);
    tracker.current.configure(thresholds);
    setCalibrated(thresholds);
  }, []);

  const openTutorial = useCallback(() => {
    const next = new CalibrationSession();
    session.current = next;
    tracker.current.reset();
    clearGestureFocus();
    hideCursor(cursorRef.current, cursor);
    setCalibrated(null);
    setWelcome(false);
    saveGesturePrefs({ welcomed: true });
    setTutorial(next.view());
  }, []);

  const closeTutorial = useCallback(() => {
    const current = session.current;
    if (current && !current.done) commitCalibration(current);
    session.current = null;
    tracker.current.reset();
    setTutorial(null);
  }, [commitCalibration]);

  const closeWelcome = useCallback(() => {
    saveGesturePrefs({ welcomed: true });
    setWelcome(false);
  }, []);

  const skipStep = useCallback(() => {
    const current = session.current;
    if (!current) return;
    current.skip();
    if (current.done) commitCalibration(current);
    setTutorial(current.view(performance.now()));
  }, [commitCalibration]);

  const stop = useCallback(() => {
    wanted.current = false;
    session.current = null;
    setTutorial(null);
    setWelcome(false);
    camera.current?.stop();
    camera.current = null;
    tracker.current.reset();
    pointer.current.reset();
    hideCursor(cursorRef.current, cursor);
    setGestureMode(false);
    clearGestureFocus();
    setCameraState("off", null);
    setStatus("off");
  }, []);

  const start = useCallback(async () => {
    const video = videoRef.current;
    wanted.current = true;
    if (!video || camera.current || starting.current) return;
    starting.current = true;
    setStatus("loading");
    setCameraState("loading", null);
    setStage({ stage: "camera" });
    // La primera vez, la cámara a pantalla completa: se ve mientras carga y al prender.
    if (!loadGesturePrefs().welcomed) setWelcome(true);
    const saved = loadCalibration();
    tracker.current.configure(saved ?? DEFAULT_THRESHOLDS);
    try {
      let shown = "";
      let shownStep = "";
      let lastT = 0;
      const started = await startHandCamera(
        video,
        (frame) => {
          const { hands, world, t, aspect } = frame;
          emitHandFrame(frame);
          const dt = Math.min(0.1, Math.max(0, (t - lastT) / 1000));
          lastT = t;
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            if (canvas.width !== video.videoWidth && video.videoWidth > 0) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            drawHands(ctx, hands, t);
          }
          const { captured: taken, mode } = live.current;
          if (taken) return;
          if (session.current && stageRef.current) placeGhosts(stageRef.current, hands);
          const calibrating = session.current;
          let state: PanelState;
          if (calibrating) {
            // Durante la calibración los gestos se miden, no navegan.
            if (!calibrating.done) {
              calibrating.update(hands, t, aspect, world);
              if (calibrating.done) commitCalibration(calibrating);
            }
            const view = calibrating.view(t);
            const step = `${view.step}:${view.celebrating}:${view.hands}:${view.pose}:${Math.round(view.progress * 30)}:${Math.round(view.tilt / 2)}`;
            if (step !== shownStep) {
              shownStep = step;
              setTutorial(view);
            }
            state = { hands: view.hands, pose: view.pose, hold: 0 };
          } else {
            const events = tracker.current.update(hands, t, aspect, world);
            if (mode === "pointer") {
              movePointer(
                cursorRef.current,
                cursor,
                pointer.current.update(primaryHand(hands), t),
                tracker.current.state.pose,
              );
              const at = cursor.current;
              const speed = tracker.current.state.tilt;
              if (at && speed !== 0) scrollAt(at.x, at.y, speed * SCROLL_SPEED * dt);
            }
            events.forEach(apply);
            state = tracker.current.state;
          }
          const key = `${state.hands}:${state.pose}:${Math.round(state.hold * 30)}`;
          if (key !== shown) {
            shown = key;
            setPose({ hands: state.hands, pose: state.pose, hold: state.hold });
          }
        },
        setStage,
      );
      // Lo apagaron mientras cargaba.
      if (!wanted.current) {
        started.stop();
        return;
      }
      camera.current = started;
      setGestureMode(true);
      setCameraState("on", started.stream);
      setStatus("on");
    } catch (error) {
      setStatus("off");
      setWelcome(false);
      setCameraState("off", null);
      const reason = error instanceof HandCameraError ? error.reason : "unavailable";
      const message = copy[localeRef.current].errors[reason];
      toast({ tone: "danger", title: message.title, description: message.text });
    } finally {
      starting.current = false;
    }
  }, [apply, commitCalibration, toast]);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => registerCameraController({ start: () => void start(), stop }), [start, stop]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("gestures") !== "1") return;
    // Fuera del cuerpo del efecto: arrancar cambia el estado (cargando, encendido).
    const timer = window.setTimeout(() => void start(), 0);
    return () => window.clearTimeout(timer);
  }, [start]);

  useEffect(() => stop, [stop]);

  const open = status !== "off";
  const overlay = tutorial !== null || welcome;
  const shown = open && !overlay && !captured;
  const showVideo = prefs.view === "camera";
  const setMode = (mode: GestureMode) => saveGesturePrefs({ mode });
  const setView = (view: GestureView) => saveGesturePrefs({ view });

  return (
    <div
      data-gesture-ui
      className={cn(
        // El contenedor no recibe clics: el panel cerrado sigue montado (invisible) encima de
        // la página y no puede tapar lo que hay debajo.
        "pointer-events-none fixed right-[max(var(--page-inset,1rem),1rem)] z-50 flex flex-col items-end gap-3",
        "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] tv:right-(--safe-x) tv:bottom-(--safe-y) desktop:bottom-6",
      )}
    >
      {/* Siempre montado: el video que recibe la cámara es siempre el mismo elemento. */}
      <motion.section
        aria-label={t.panel}
        aria-hidden={!shown}
        initial={false}
        animate={
          shown
            ? { opacity: 1, y: 0, scale: 1, visibility: "visible" }
            : open
              ? // Con el tutorial, la bienvenida o el sandbox el panel se esconde; la cámara sigue.
                { opacity: 0, y: 16, scale: 0.96 }
              : { opacity: 0, y: 16, scale: 0.96, transitionEnd: { visibility: "hidden" } }
        }
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className={cn(
          "glass w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl shadow-glow-md",
          shown && "pointer-events-auto",
        )}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-[#040a0b]">
          {/* La imagen de la cámara: se ve en "Cámara + mano"; con "Solo la mano", solo el dibujo. */}
          <video
            ref={videoRef}
            muted
            playsInline
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 size-full [transform:scaleX(-1)] object-cover transition-opacity duration-(--duration-base)",
              showVideo ? "opacity-100" : "opacity-0",
            )}
          />
          {!showVideo && (
            <div
              aria-hidden
              className="absolute inset-0 [background-image:radial-gradient(75%_70%_at_50%_50%,rgb(0_221_179/0.14),transparent_70%),linear-gradient(rgb(0_221_179/0.07)_1px,transparent_1px),linear-gradient(90deg,rgb(0_221_179/0.07)_1px,transparent_1px)] [background-size:100%_100%,20px_20px,20px_20px]"
            />
          )}
          {/* Espejado: la mano derecha aparece a la derecha, como en un espejo. */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 size-full [transform:scaleX(-1)] object-cover"
          />
          {status === "on" && pose.hands === 0 && (
            <div
              className={cn(
                "absolute inset-0 flex flex-col items-center justify-center gap-2 text-caption text-text-secondary",
                showVideo && "bg-black/35 text-text-primary",
              )}
            >
              <span aria-hidden className="h-14 opacity-70">
                <HandGlyph shape="open" tone="muted" />
              </span>
              {g.showHand}
            </div>
          )}
          {status === "loading" && (
            <div
              role="status"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-caption text-text-secondary"
            >
              <span className="flex items-center gap-2">
                <Loader2 aria-hidden className="size-4 animate-spin text-brand-teal" />
                {stageLabel(stage, locale)}
              </span>
              {stage.stage === "model" && stage.progress !== null && (
                <span aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <span
                    className="block h-full rounded-full bg-linear-to-r from-brand-teal to-brand-cyan transition-[width] duration-(--duration-fast)"
                    style={{ width: `${Math.round(stage.progress * 100)}%` }}
                  />
                </span>
              )}
            </div>
          )}
          <AnimatePresence>
            {last && (
              <motion.p
                key={last.id}
                role="status"
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="absolute top-2 left-2 rounded-full bg-brand-teal px-3 py-1 text-caption font-semibold text-black"
              >
                {describe(last.event, last.mode, locale)}
              </motion.p>
            )}
          </AnimatePresence>
          {pose.hold > 0 && (
            <div role="status" className="absolute inset-0 grid place-items-center bg-black/35">
              <span className="relative grid size-28 place-items-center">
                <HoldRing progress={pose.hold} className="absolute inset-0" />
                <span className="text-caption font-semibold text-text-primary">{t.back}</span>
              </span>
            </div>
          )}
          <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2.5 py-1 text-caption text-text-primary">
            {pose.hands === 0
              ? t.noHands
              : `${pose.hands === 2 ? t.twoHands : ""}${g.poseTitle[pose.pose]}`}
          </span>
        </div>
        <div className="flex flex-col gap-2 bg-black/55 p-3">
          <SegmentedControl<GestureMode>
            label={t.modeLabel}
            size="sm"
            value={prefs.mode}
            defaultValue="focus"
            onValueChange={setMode}
            className="w-full [&>button]:flex-1"
            options={[
              { value: "focus", label: t.focus, icon: <ScanLine aria-hidden /> },
              { value: "pointer", label: t.pointer, icon: <MousePointer2 aria-hidden /> },
            ]}
          />
          <SegmentedControl<GestureView>
            label={t.viewLabel}
            size="sm"
            value={prefs.view}
            defaultValue="camera"
            onValueChange={setView}
            className="w-full [&>button]:flex-1"
            options={[
              { value: "camera", label: t.camera, icon: <Camera aria-hidden /> },
              { value: "hand", label: t.hand, icon: <Hand aria-hidden /> },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={openTutorial}
              disabled={status !== "on"}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-3 text-caption font-semibold text-brand-teal ring-1 ring-brand-teal/40 transition-colors hover:bg-brand-teal/10 disabled:opacity-40"
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              {t.tutorial}
            </button>
            <Link
              href="/gestos"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-3 text-caption font-semibold text-text-primary ring-1 ring-white/15 transition-colors hover:bg-white/10"
            >
              <Gamepad2 aria-hidden className="size-4" />
              {t.play}
            </Link>
          </div>
        </div>
      </motion.section>
      {/* Por encima de toda la app (barras de navegación incluidas). Solo existen con la
          cámara prendida, así que nunca se renderizan en el servidor. */}
      {open &&
        createPortal(
          <>
            <AnimatePresence>
              {welcome && !tutorial && (
                <GestureWelcome
                  loading={status === "loading" ? stage : null}
                  hands={pose.hands}
                  pose={pose.pose}
                  mode={prefs.mode}
                  view={prefs.view}
                  reduce={reducedMotion}
                  onMode={setMode}
                  onView={setView}
                  onTutorial={openTutorial}
                  onClose={closeWelcome}
                />
              )}
              {tutorial && (
                <GestureTutorial
                  view={tutorial}
                  stageRef={stageRef}
                  result={calibrated}
                  reduce={reducedMotion}
                  onSkip={skipStep}
                  onClose={closeTutorial}
                />
              )}
            </AnimatePresence>
            <PointerCursor cursorRef={cursorRef} />
          </>,
          document.body,
        )}
      <button
        type="button"
        aria-pressed={open}
        onClick={() => (open ? stop() : void start())}
        className={cn(
          "glass pointer-events-auto flex h-12 items-center gap-2 rounded-full px-4 text-body font-medium text-text-primary shadow-glow-sm",
          "transition-transform duration-(--duration-fast) hover:[transform:scale(1.05)] active:[transform:scale(0.95)]",
          open && "bg-black/80 text-brand-teal ring-1 ring-brand-teal/60",
          captured && "invisible",
        )}
      >
        {open ? <X aria-hidden className="size-5" /> : <Hand aria-hidden className="size-5" />}
        {open ? t.off : t.on}
      </button>
    </div>
  );
}

/**
 * El puntero del modo puntero: un aro que sigue a la mano. Se mueve en cada cuadro sin
 * pasar por React (`movePointer`); con la pinza se achica y se llena (clic).
 */
function PointerCursor({ cursorRef }: { cursorRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={cursorRef}
      data-gesture-ui
      aria-hidden
      className="group pointer-events-none fixed top-0 left-0 z-[170] opacity-0 transition-opacity duration-150"
      style={{ transform: "translate3d(-200px, -200px, 0)" }}
    >
      <span
        className={cn(
          "absolute -top-5 -left-5 block size-10 rounded-full bg-brand-teal/15 shadow-[0_0_24px_rgb(0_221_179/0.6)] ring-2 ring-brand-teal",
          "transition-[transform,background-color] duration-100",
          "group-data-[pose=pinch]:[transform:scale(0.6)] group-data-[pose=pinch]:bg-brand-teal",
          "group-data-[pose=fist]:ring-amber-300",
        )}
      />
      <span className="absolute -top-1 -left-1 block size-2 rounded-full bg-white" />
    </div>
  );
}

function hideCursor(
  element: HTMLDivElement | null,
  cursor: { current: { x: number; y: number } | null },
): void {
  cursor.current = null;
  if (element) element.style.opacity = "0";
  clearGestureFocus();
}

/** Lleva el puntero a donde está la mano (0–1 de la pantalla) y marca lo que tiene debajo. */
function movePointer(
  element: HTMLDivElement | null,
  cursor: { current: { x: number; y: number } | null },
  at: { x: number; y: number } | null,
  pose: Pose,
): void {
  if (!at) {
    hideCursor(element, cursor);
    return;
  }
  const x = at.x * window.innerWidth;
  const y = at.y * window.innerHeight;
  cursor.current = { x, y };
  if (element) {
    element.style.opacity = "1";
    element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    element.dataset.pose = pose;
  }
  hoverAt(x, y);
}
