"use client";

import { Hand, Loader2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/components/motion";
import { activeSection, NAV_ITEMS } from "@/components/navigation/nav-items";
import { useToast } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { GestureTracker, setGestureMode, type GestureEvent, type Pose } from "@/lib/gestures";
import { cn } from "@/lib/utils/cn";

import { clearGestureFocus, goBack, moveFocus, selectFocused } from "./gesture-actions";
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

const HELP = [
  ["✋ ↔ ↕", "Mano abierta, deslizá: mover el foco"],
  ["🤏", "Pinza (pulgar e índice): seleccionar"],
  ["✊", "Puño sostenido: volver"],
  ["🙌 ↔", "Dos manos abiertas: cambiar de sección"],
] as const;

/**
 * Control por gestos: un botón prende la cámara y el modelo de manos; un panel muestra la
 * cámara con el esqueleto de las manos, la pose y el último gesto. Los gestos mueven el foco
 * (también en mobile y desktop), seleccionan, vuelven y cambian de sección. `?gestures=1`
 * lo prende al entrar.
 */
export function GestureControl() {
  const tv = useDeviceTier() === "tv";
  const reducedMotion = usePrefersReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [status, setStatus] = useState<Status>("off");
  const [stage, setStage] = useState<HandCameraStage>({ stage: "camera" });
  const [pose, setPose] = useState<{ hands: number; pose: Pose }>({ hands: 0, pose: "none" });
  const [last, setLast] = useState<{ id: number; label: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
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

  const stop = useCallback(() => {
    wanted.current = false;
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
    try {
      let shown = "";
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
            drawHands(ctx, video, hands, t);
          }
          const events = tracker.current.update(hands, t);
          events.forEach(apply);
          const state = tracker.current.state;
          const key = `${state.hands}:${state.pose}`;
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
  }, [apply, toast]);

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
        aria-hidden={!open}
        initial={false}
        animate={
          open
            ? { opacity: 1, y: 0, scale: 1, visibility: "visible" }
            : { opacity: 0, y: 16, scale: 0.96, transitionEnd: { visibility: "hidden" } }
        }
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className={cn(
          "glass w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-xl shadow-glow-md",
          open && "pointer-events-auto",
        )}
      >
        <div className="relative aspect-[4/3] bg-black">
          {/* Espejado: la mano derecha aparece a la derecha, como en un espejo. */}
          <video
            ref={videoRef}
            muted
            playsInline
            className="absolute inset-0 size-full -scale-x-100 object-cover opacity-80"
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 size-full -scale-x-100 object-cover"
          />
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
          <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2.5 py-1 text-caption text-text-primary">
            {pose.hands === 0
              ? "Sin manos"
              : `${pose.hands === 2 ? "2 manos · " : ""}${POSE_LABEL[pose.pose]}`}
          </span>
        </div>
        <ul className="space-y-1.5 bg-black/55 p-3 text-caption text-text-secondary">
          {HELP.map(([icon, text]) => (
            <li key={text} className="flex gap-2">
              <span aria-hidden className="w-14 shrink-0 whitespace-nowrap text-text-primary">
                {icon}
              </span>
              {text}
            </li>
          ))}
        </ul>
      </motion.section>
      <button
        type="button"
        aria-pressed={open}
        onClick={() => (open ? stop() : void start())}
        className={cn(
          "glass pointer-events-auto flex h-12 items-center gap-2 rounded-full px-4 text-body font-medium text-text-primary shadow-glow-sm",
          "transition-transform duration-(--duration-fast) hover:scale-105 active:scale-95",
          open && "bg-black/80 text-brand-teal ring-1 ring-brand-teal/60",
        )}
      >
        {open ? <X aria-hidden className="size-5" /> : <Hand aria-hidden className="size-5" />}
        {open ? "Apagar gestos" : "Gestos"}
      </button>
    </div>
  );
}
