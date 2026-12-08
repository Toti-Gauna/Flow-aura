"use client";

import { X } from "lucide-react";
import { motion } from "motion/react";
import { useId, type RefObject } from "react";

import type { CalibrationStep, CalibrationView, Pose, SwipeThresholds } from "@/lib/gestures";
import { cn } from "@/lib/utils/cn";

import { StepArt } from "./hand-art";

const COPY: Record<CalibrationStep | "done", { title: string; text: string }> = {
  hand: {
    title: "Mostrá la mano",
    text: "Poné la mano abierta frente a la cámara, con la palma hacia la pantalla, y dejala quieta un momento.",
  },
  right: {
    title: "Deslizá a la derecha",
    text: "Con la mano abierta o señalando con el índice, movela hacia tu derecha, como pasando una página.",
  },
  left: {
    title: "Deslizá a la izquierda",
    text: "Ahora hacia tu izquierda. Con un movimiento corto y decidido alcanza.",
  },
  up: {
    title: "Subí la mano",
    text: "Un movimiento corto hacia arriba, con la mano o con el índice. No hace falta levantar el brazo.",
  },
  down: {
    title: "Bajá la mano",
    text: "Y un movimiento corto hacia abajo.",
  },
  pinch: {
    title: "Hacé la pinza",
    text: "Juntá la punta del pulgar con la del índice: así se elige lo que está marcado.",
  },
  fist: {
    title: "Cerrá el puño y sostenelo",
    text: "Cerralo y dejalo quieto un segundo: es «volver». Si cerrás la mano al pasar, no pasa nada.",
  },
  sections: {
    title: "Dos manos: cambiar de sección",
    text: "Mostrá las dos manos abiertas y deslizalas juntas hacia un costado. Es opcional.",
  },
  done: {
    title: "¡Listo!",
    text: "Los gestos quedaron ajustados a tu movimiento. Podés calibrar de nuevo cuando quieras desde el panel.",
  },
};

const POSE_LABEL: Record<Pose, string> = {
  open: "mano abierta",
  pinch: "pinza",
  fist: "puño",
  point: "índice",
  none: "tu mano",
};

export interface GestureTutorialProps {
  view: CalibrationView;
  /** Canvas donde el panel dibuja la cámara con el esqueleto de las manos. */
  previewRef: RefObject<HTMLCanvasElement | null>;
  /** Umbrales resultantes (en el final). */
  result: SwipeThresholds | null;
  reduce: boolean;
  onSkip: () => void;
  onClose: () => void;
}

/**
 * Tutorial y calibración de los gestos: un paso por gesto, con la mano dibujada haciendo
 * el movimiento, lo que la cámara está viendo y el avance. Cada paso se completa haciendo
 * el gesto de verdad (o se saltea); los deslizamientos miden cuánto mueve la mano cada
 * persona.
 */
export function GestureTutorial({
  view,
  previewRef,
  result,
  reduce,
  onSkip,
  onClose,
}: GestureTutorialProps) {
  const titleId = useId();
  const { step } = view;
  const copy = COPY[step];
  const done = step === "done";
  const seen =
    view.hands === 0
      ? "No veo tu mano"
      : view.hands === 2
        ? "Te veo: dos manos"
        : `Te veo: ${POSE_LABEL[view.pose]}`;

  return (
    <motion.section
      data-gesture-ui
      role="dialog"
      aria-labelledby={titleId}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className={cn(
        "pointer-events-auto fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[60] mx-auto max-w-md overflow-hidden rounded-2xl",
        "bg-[#071113]/95 shadow-[0_30px_90px_-30px_rgb(0_0_0/0.9),0_0_0_1px_rgb(0_221_179/0.28)] backdrop-blur-xl",
        "tv:top-(--safe-y) tv:max-w-2xl desktop:top-24",
      )}
    >
      <header className="flex items-center gap-3 px-4 pt-3">
        <p className="text-caption font-semibold tracking-[0.18em] text-brand-teal uppercase">
          Calibrar gestos
        </p>
        <p className="text-caption text-text-secondary tabular-nums">
          {done ? "Completo" : `Paso ${view.index + 1} de ${view.total}`}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar el tutorial"
          className="ml-auto grid size-9 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/10 hover:text-text-primary"
        >
          <X aria-hidden className="size-5" />
        </button>
      </header>

      <div className="mx-4 mt-3 grid h-40 grid-cols-2 gap-2 tv:h-64">
        <div className="overflow-hidden rounded-xl bg-[#060d0e] ring-1 ring-white/8">
          <StepArt
            step={step}
            progress={view.progress}
            celebrating={view.celebrating}
            reduce={reduce}
          />
        </div>
        <div className="relative overflow-hidden rounded-xl bg-black ring-1 ring-white/8">
          {/* Espejada, como el panel: la mano derecha aparece a la derecha. */}
          <canvas
            ref={previewRef}
            width={480}
            height={480}
            className="absolute inset-0 size-full -scale-x-100"
          />
          <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-text-secondary uppercase">
            Tu cámara
          </span>
          {!done && (
            <span
              role="status"
              className={cn(
                "absolute inset-x-2 bottom-2 inline-flex items-center justify-center gap-1.5 rounded-full px-2 py-1 text-caption font-medium backdrop-blur",
                view.hands === 0 ? "bg-amber-950/70 text-amber-200" : "bg-black/60 text-brand-teal",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  view.hands === 0 ? "bg-amber-300" : "animate-pulse bg-brand-teal",
                )}
              />
              <span className="truncate">{seen}</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 px-4 pt-3 pb-4">
        <motion.h2
          key={step}
          id={titleId}
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="font-display text-title font-semibold text-text-primary"
        >
          {copy.title}
        </motion.h2>
        <p className="text-body text-text-secondary">{copy.text}</p>
        {done && result && (
          <p className="text-caption text-text-secondary">
            Al costado alcanza con mover la mano un{" "}
            <strong className="text-text-primary">{Math.round(result.swipeX * 100)} %</strong> del
            cuadro; arriba y abajo, un{" "}
            <strong className="text-text-primary">{Math.round(result.swipeY * 100)} %</strong>.
          </p>
        )}

        <div className="mt-1 flex items-center gap-3">
          <ol aria-label="Pasos" className="flex gap-1.5">
            {Array.from({ length: view.total }, (_, i) => (
              <li
                key={i}
                aria-current={i === view.index && !done ? "step" : undefined}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  i < view.index || done
                    ? "w-1.5 bg-brand-teal"
                    : i === view.index
                      ? "w-5 bg-brand-teal/80"
                      : "w-1.5 bg-white/20",
                )}
              />
            ))}
          </ol>
          <div className="ml-auto flex gap-2">
            {done ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center rounded-full bg-brand-teal px-6 text-body font-semibold text-black shadow-[0_0_24px_rgb(0_221_179/0.45)] transition-transform hover:scale-[1.03] active:scale-95"
              >
                Empezar
              </button>
            ) : (
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex min-h-11 items-center rounded-full px-4 text-body font-medium text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                {step === "sections" ? "Terminar sin este" : "Saltear"}
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
