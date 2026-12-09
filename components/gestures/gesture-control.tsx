"use client";

import { Hand, Loader2, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { usePrefersReducedMotion } from "@/components/motion";
import { activeSection, NAV_ITEMS } from "@/components/navigation/nav-items";
import { useToast } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import {
  CalibrationSession,
  DEFAULT_THRESHOLDS,
  GestureTracker,
  loadCalibration,
  saveCalibration,
  setGestureMode,
  type CalibrationView,
  type GestureEvent,
  type Pose,
  type SwipeThresholds,
} from "@/lib/gestures";
import { cn } from "@/lib/utils/cn";

import { clearGestureFocus, goBack, moveFocus, selectFocused } from "./gesture-actions";
import { GestureTutorial, placeGhosts } from "./gesture-tutorial";
import { HandGlyph, HoldRing } from "./hand-art";
import {
  HandCameraError,
  startHandCamera,
  type HandCamera,
  type HandCameraStage,
} from "./hand-camera";
import { drawHands } from "./hand-overlay";

type Status = "off" | "loading" | "on";

const POSE_LABEL: Record<Pose, string> = {
  open: "Mano abierta",
  pinch: "Pinza",
  fist: "Puño",
  point: "Índice",
  none: "Mano",
};

const ARROW = { up: "↑", down: "↓", left: "←", right: "→" } as const;

/** Qué se ve mientras carga: pedir la cámara, bajar el modelo (con avance) y arrancarlo. */
function stageLabel(stage: HandCameraStage): string {
  switch (stage.stage) {
    case "camera":
      return "Pidiendo la cámara…";
    case "model":
      return stage.progress === null
        ? "Bajando el modelo de manos…"
        : `Bajando el modelo de manos… ${Math.round(stage.progress * 100)} %`;
    case "starting":
      return "Preparando el reconocimiento…";
  }
}

function describe(event: GestureEvent): string {
  switch (event.type) {
    case "move":
      return `${ARROW[event.direction]} Mover`;
    case "select":
      return "Seleccionar";
    case "back":
      return "Volver";
    case "section":
      return event.direction === "next" ? "Sección siguiente →" : "← Sección anterior";
  }
}

/** Ancho/alto de la imagen de la cámara (4:3 hasta que llegue el primer cuadro). */
const aspectOf = (video: HTMLVideoElement) =>
  video.videoWidth > 0 && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : 4 / 3;

/**
 * Control por gestos: un botón prende la cámara y el modelo de manos; un panel muestra el
 * esqueleto de las manos (dibujado: la imagen de la cámara no se muestra nunca), la pose y
 * el último gesto. Los gestos mueven el foco (también en mobile y desktop), seleccionan,
 * vuelven y cambian de sección. Las instrucciones son el tutorial a pantalla completa, que
 * además calibra. `?gestures=1` lo prende al entrar.
 */
export function GestureControl() {
  const tv = useDeviceTier() === "tv";
  const reducedMotion = usePrefersReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [status, setStatus] = useState<Status>("off");
  const [stage, setStage] = useState<HandCameraStage>({ stage: "camera" });
  const [pose, setPose] = useState<{ hands: number; pose: Pose; hold: number }>({
    hands: 0,
    pose: "none",
    hold: 0,
  });
  const [tutorial, setTutorial] = useState<CalibrationView | null>(null);
  const [calibrated, setCalibrated] = useState<SwipeThresholds | null>(null);
  const session = useRef<CalibrationSession | null>(null);
  const [last, setLast] = useState<{ id: number; label: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const camera = useRef<HandCamera | null>(null);
  // Encendido pedido y carga en curso: apagar durante la carga cancela el arranque.
  const wanted = useRef(false);
  const starting = useRef(false);
  const tracker = useRef(new GestureTracker());
  // Lo que cambia con cada render, leído desde el bucle de la cámara sin reiniciarlo.
  const live = useRef({ tv, reducedMotion, pathname, router });
  useEffect(() => {
    live.current = { tv, reducedMotion, pathname, router };
  });

  const apply = useCallback((event: GestureEvent) => {
    const { tv: onTv, reducedMotion: still, pathname: path, router: nav } = live.current;
    if (event.type === "move") moveFocus(event.direction, onTv, !still);
    else if (event.type === "select") selectFocused();
    else if (event.type === "back") goBack(() => nav.back());
    else {
      const current = NAV_ITEMS.findIndex((item) => item.href === activeSection(path));
      const step = event.direction === "next" ? 1 : -1;
      const next = NAV_ITEMS[(Math.max(current, 0) + step + NAV_ITEMS.length) % NAV_ITEMS.length];
      if (next) nav.push(next.href);
    }
    setLast((prev) => ({ id: (prev?.id ?? 0) + 1, label: describe(event) }));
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
    setCalibrated(null);
    setTutorial(next.view());
  }, []);

  const closeTutorial = useCallback(() => {
    const current = session.current;
    if (current && !current.done) commitCalibration(current);
    session.current = null;
    tracker.current.reset();
    setTutorial(null);
  }, [commitCalibration]);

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
    camera.current?.stop();
    camera.current = null;
    tracker.current.reset();
    setGestureMode(false);
    clearGestureFocus();
    setStatus("off");
  }, []);

  const start = useCallback(async () => {
    const video = videoRef.current;
    wanted.current = true;
    if (!video || camera.current || starting.current) return;
    starting.current = true;
    setStatus("loading");
    setStage({ stage: "camera" });
    const saved = loadCalibration();
    tracker.current.configure(saved ?? DEFAULT_THRESHOLDS);
    try {
      let shown = "";
      let shownStep = "";
      const started = await startHandCamera(
        video,
        ({ hands, t }) => {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            if (canvas.width !== video.videoWidth && video.videoWidth > 0) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            drawHands(ctx, hands, t);
          }
          if (session.current && stageRef.current) placeGhosts(stageRef.current, hands);
          const aspect = aspectOf(video);
          const calibrating = session.current;
          let state = tracker.current.state;
          if (calibrating) {
            // Durante la calibración los gestos se miden, no navegan.
            if (!calibrating.done) {
              calibrating.update(hands, t, aspect);
              if (calibrating.done) commitCalibration(calibrating);
            }
            const view = calibrating.view(t);
            const step = `${view.step}:${view.celebrating}:${view.hands}:${view.pose}:${Math.round(view.progress * 30)}`;
            if (step !== shownStep) {
              shownStep = step;
              setTutorial(view);
            }
            state = { hands: view.hands, pose: view.pose, hold: 0 };
          } else {
            tracker.current.update(hands, t, aspect).forEach(apply);
            state = tracker.current.state;
          }
          const key = `${state.hands}:${state.pose}:${Math.round(state.hold * 30)}`;
          if (key !== shown) {
            shown = key;
            setPose(state);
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
      setStatus("on");
      // La primera vez, el tutorial: enseña los gestos y mide el movimiento de la persona.
      if (!saved) openTutorial();
    } catch (error) {
      setStatus("off");
      const reason = error instanceof HandCameraError ? error.reason : "unavailable";
      toast({
        tone: "danger",
        title:
          reason === "denied"
            ? "Sin permiso para la cámara"
            : reason === "model"
              ? "No se pudo cargar el modelo de manos"
              : "No hay una cámara disponible",
        description:
          reason === "denied"
            ? "Habilitá la cámara para este sitio en el navegador y probá de nuevo."
            : reason === "model"
              ? "Revisá la conexión y probá de nuevo. Hace falta un navegador actualizado (en iPhone, iOS 16.4 o más)."
              : "Probá de nuevo en un rato o desde otro dispositivo.",
      });
    } finally {
      starting.current = false;
    }
  }, [apply, commitCalibration, openTutorial, toast]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("gestures") !== "1") return;
    // Fuera del cuerpo del efecto: arrancar cambia el estado (cargando, encendido).
    const timer = window.setTimeout(() => void start(), 0);
    return () => window.clearTimeout(timer);
  }, [start]);

  useEffect(() => stop, [stop]);

  const open = status !== "off";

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
        aria-label="Control por gestos"
        aria-hidden={!open || tutorial !== null}
        initial={false}
        animate={
          open && !tutorial
            ? { opacity: 1, y: 0, scale: 1, visibility: "visible" }
            : open
              ? // Con el tutorial abierto el panel se esconde; la cámara sigue corriendo.
                { opacity: 0, y: 16, scale: 0.96 }
              : { opacity: 0, y: 16, scale: 0.96, transitionEnd: { visibility: "hidden" } }
        }
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className={cn(
          "glass w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-xl shadow-glow-md",
          open && !tutorial && "pointer-events-auto",
        )}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-[#040a0b]">
          {/* La cámara alimenta al modelo pero no se muestra: solo el dibujo de las manos. */}
          <video
            ref={videoRef}
            muted
            playsInline
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full opacity-0"
          />
          <div
            aria-hidden
            className="absolute inset-0 [background-image:radial-gradient(75%_70%_at_50%_50%,rgb(0_221_179/0.14),transparent_70%),linear-gradient(rgb(0_221_179/0.07)_1px,transparent_1px),linear-gradient(90deg,rgb(0_221_179/0.07)_1px,transparent_1px)] [background-size:100%_100%,20px_20px,20px_20px]"
          />
          {/* Espejado: la mano derecha aparece a la derecha, como en un espejo. */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 size-full [transform:scaleX(-1)] object-cover"
          />
          {status === "on" && pose.hands === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-caption text-text-secondary">
              <span aria-hidden className="h-14 opacity-70">
                <HandGlyph shape="open" tone="muted" />
              </span>
              Mostrá una mano a la cámara
            </div>
          )}
          {status === "loading" && (
            <div
              role="status"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-caption text-text-secondary"
            >
              <span className="flex items-center gap-2">
                <Loader2 aria-hidden className="size-4 animate-spin text-brand-teal" />
                {stageLabel(stage)}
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
                {last.label}
              </motion.p>
            )}
          </AnimatePresence>
          {pose.hold > 0 && (
            <div role="status" className="absolute inset-0 grid place-items-center bg-black/35">
              <span className="relative grid size-28 place-items-center">
                <HoldRing progress={pose.hold} className="absolute inset-0" />
                <span className="text-caption font-semibold text-text-primary">Volver</span>
              </span>
            </div>
          )}
          <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2.5 py-1 text-caption text-text-primary">
            {pose.hands === 0
              ? "Sin manos"
              : `${pose.hands === 2 ? "2 manos · " : ""}${POSE_LABEL[pose.pose]}`}
          </span>
        </div>
        {!tutorial && (
          <div className="bg-black/55 p-3">
            <button
              type="button"
              onClick={openTutorial}
              disabled={status !== "on"}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full px-3 text-caption font-semibold text-brand-teal ring-1 ring-brand-teal/40 transition-colors hover:bg-brand-teal/10 disabled:opacity-40"
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              Instrucciones y calibración
            </button>
          </div>
        )}
      </motion.section>
      {/* Por encima de toda la app (barras de navegación incluidas). Solo existe con la cámara
          prendida, así que nunca se renderiza en el servidor. */}
      {open &&
        createPortal(
          <AnimatePresence>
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
          </AnimatePresence>,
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
        )}
      >
        {open ? <X aria-hidden className="size-5" /> : <Hand aria-hidden className="size-5" />}
        {open ? "Apagar gestos" : "Gestos"}
      </button>
    </div>
  );
}
