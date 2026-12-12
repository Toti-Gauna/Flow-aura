"use client";

import { ArrowLeft, ArrowRight, Check, RotateCcw, ScanFace, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, setFocus } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import {
  assessFace,
  ENROLL_LIMITS,
  ENROLL_STEADY_FRAMES,
  ENROLL_STEPS,
  enrollmentIsConsistent,
  estimateYaw,
  meanDescriptor,
  poseMatchesStep,
  saveFace,
  type EnrollStep,
  type FaceBox,
  type FaceIssue,
  type Point,
} from "@/lib/biometrics";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { engineStageLabel, faceCopy } from "./copy";
import { measureBrightness } from "./face-engine";
import { SensorViewport, type SensorTone } from "./sensor-viewport";
import { testYawOverride } from "./test-hook";
import { startFaceLoop, useFaceSensor } from "./use-face-sensor";

const copy = defineCopy({
  es: {
    step: {
      front: "Mirá de frente a la cámara",
      left: "Girá apenas la cabeza hacia tu izquierda",
      right: "Girá apenas la cabeza hacia tu derecha",
    } satisfies Record<EnrollStep, string>,
    stepShort: {
      front: "De frente",
      left: "Izquierda",
      right: "Derecha",
    } satisfies Record<EnrollStep, string>,
    pose: {
      front: "Mirá de frente",
      left: "Un poco a la izquierda",
      right: "Un poco a la derecha",
    } satisfies Record<EnrollStep, string>,
    tooFar: "No tanto: girá apenas",
    capturing: "Capturando",
    captured: "Capturado",
    hold: "Así, quedate quieto…",
    stepOf: (current: number, total: number): string => `Paso ${current} de ${total}`,
    saved: "Rostro registrado",
    savedText: "Listo: ya podés desbloquear este perfil con tu cara en este dispositivo.",
    inconsistent: "Las capturas no salieron parejas. Probemos de nuevo, con buena luz.",
    storage: "No se pudo guardar en este dispositivo.",
    failedStatus: "Registro incompleto",
    again: "Empezar de nuevo",
    cancel: "Cancelar",
    done: "Listo",
  },
  en: {
    step: {
      front: "Look straight at the camera",
      left: "Turn your head slightly to your left",
      right: "Turn your head slightly to your right",
    },
    stepShort: { front: "Front", left: "Left", right: "Right" },
    pose: { front: "Look straight ahead", left: "Slightly left", right: "Slightly right" },
    tooFar: "Not that much: just slightly",
    capturing: "Capturing",
    captured: "Captured",
    hold: "That's it, hold still…",
    stepOf: (current, total) => `Step ${current} of ${total}`,
    saved: "Face enrolled",
    savedText: "Done: you can now unlock this profile with your face on this device.",
    inconsistent: "The captures didn't come out consistent. Let's try again, with good light.",
    storage: "It couldn't be saved on this device.",
    failedStatus: "Enrollment incomplete",
    again: "Start over",
    cancel: "Cancel",
    done: "Done",
  },
});

interface Capture {
  /** Paso actual (índice de `ENROLL_STEPS`); igual al largo cuando terminó. */
  index: number;
  /** Cuadros buenos seguidos en este paso. */
  steady: number;
  issue: FaceIssue | null;
  /** La pose no es la que pide el paso. */
  wrongPose: boolean;
  /** Giró más de lo pedido. */
  tooFar: boolean;
  box: FaceBox | null;
  points: Point[] | null;
  /** Recién se capturó un paso (pausa breve antes del siguiente). */
  justCaptured: boolean;
  result: "pending" | "saved" | "inconsistent" | "storage";
}

const START: Capture = {
  index: 0,
  steady: 0,
  issue: "none",
  wrongPose: false,
  tooFar: false,
  box: null,
  points: null,
  justCaptured: false,
  result: "pending",
};

/** Pausa después de cada captura (ms): se ve el tilde y da tiempo a cambiar de pose. */
const CAPTURE_PAUSE_MS = 700;
const BRIGHTNESS_EVERY = 6;

export interface FaceEnrollProps {
  profileId: string;
  /** La cara quedó guardada. */
  onDone: () => void;
  onCancel: () => void;
}

/**
 * Registro guiado de la cara de un perfil en este dispositivo: tres capturas (de frente,
 * apenas a la izquierda y apenas a la derecha), cada una con controles de calidad (una sola
 * cara, de buen tamaño, centrada, con luz y quieta varios cuadros seguidos). Solo se guardan
 * los descriptores (números), nunca la imagen.
 */
export function FaceEnroll({ profileId, onDone, onCancel }: FaceEnrollProps) {
  const t = useCopy(copy);
  const shared = useCopy(faceCopy);
  const locale = useLocale();
  const tv = useDeviceTier() === "tv";
  const [round, setRound] = useState(0);
  const [capture, setCapture] = useState<Capture>(START);
  const finished = capture.result !== "pending";
  const sensor = useFaceSensor(!finished);
  const { engine, videoRef, ready } = sensor;

  const saved = capture.result === "saved";
  const doneRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (tv) void setFocus(finished ? "face-enroll:done" : "face-enroll:cancel");
  }, [tv, finished]);

  // Al terminar, "Cancelar" desaparece: el foco pasa a "Listo" (teclado y lectores).
  useEffect(() => {
    if (saved) doneRef.current?.querySelector("button")?.focus();
  }, [saved]);

  useEffect(() => {
    if (!engine || !ready) return;
    const captured: number[][] = [];
    let index = 0;
    let steady: Float32Array[] = [];
    let previous: FaceBox | null = null;
    let pausedUntil = 0;
    let frame = 0;
    let brightness: number | null = null;
    const probe = document.createElement("canvas");

    const stop = startFaceLoop(
      () => videoRef.current,
      engine,
      (detection, now, video) => {
        if (frame % BRIGHTNESS_EVERY === 0) brightness = measureBrightness(video, probe);
        frame += 1;
        const box = detection?.box ?? null;
        const points = detection?.landmarks ?? null;
        if (now < pausedUntil) {
          previous = box;
          setCapture((current) => ({ ...current, box, points }));
          return;
        }
        const step = ENROLL_STEPS[index] as EnrollStep;
        const issue = assessFace(
          { box, others: detection?.others, score: detection?.score, brightness, previous },
          ENROLL_LIMITS,
        );
        previous = box;
        const yaw =
          detection && issue === null
            ? (testYawOverride() ?? estimateYaw(detection.landmarks))
            : null;
        const posed = yaw !== null && poseMatchesStep(step, yaw);
        if (detection && issue === null && posed) steady.push(detection.descriptor);
        else steady = [];

        let justCaptured = false;
        let result: Capture["result"] = "pending";
        if (steady.length >= ENROLL_STEADY_FRAMES) {
          // El promedio de los cuadros quietos: menos ruido que uno solo.
          const mean = meanDescriptor(steady);
          steady = [];
          if (mean) {
            captured.push(mean);
            index += 1;
            justCaptured = true;
            pausedUntil = now + CAPTURE_PAUSE_MS;
          }
          if (index >= ENROLL_STEPS.length) {
            stop();
            if (!enrollmentIsConsistent(captured)) result = "inconsistent";
            else result = saveFace(profileId, captured) ? "saved" : "storage";
          }
        }

        const sign = step === "left" ? 1 : step === "right" ? -1 : 0;
        setCapture({
          index,
          steady: steady.length,
          issue,
          wrongPose: issue === null && !posed && !justCaptured,
          tooFar: sign !== 0 && yaw !== null && yaw * sign > 0.3,
          box,
          points,
          justCaptured,
          result,
        });
      },
    );
    return stop;
  }, [engine, ready, videoRef, profileId, round]);

  const restart = () => {
    setCapture(START);
    setRound((value) => value + 1);
  };

  // ── Qué se muestra ────────────────────────────────────────────────────────
  const cameraError = sensor.camera.error;
  const blocked = cameraError !== null || sensor.engineFailed;
  const loading = !finished && !blocked && !ready;
  const running = !finished && !blocked && !loading;
  const total = ENROLL_STEPS.length;
  const step = ENROLL_STEPS[Math.min(capture.index, total - 1)] as EnrollStep;
  const progress = Math.min(
    1,
    (capture.index + Math.min(capture.steady / ENROLL_STEADY_FRAMES, 1)) / total,
  );

  let status: string;
  let tone: SensorTone = "neutral";
  let guide: string;
  let failed = false;

  if (capture.result === "saved") {
    status = t.saved;
    guide = t.savedText;
    tone = "ok";
  } else if (capture.result === "inconsistent" || capture.result === "storage") {
    status = t.failedStatus;
    guide = capture.result === "inconsistent" ? t.inconsistent : t.storage;
    tone = "error";
    failed = true;
  } else if (cameraError) {
    status = shared.noCamera;
    guide = cameraError === "denied" ? shared.cameraDenied : shared.cameraUnavailable;
    tone = "warn";
    failed = true;
  } else if (sensor.engineFailed) {
    status = t.failedStatus;
    guide = shared.engineFailed;
    tone = "error";
    failed = true;
  } else if (loading) {
    status =
      sensor.camera.status === "ready"
        ? engineStageLabel(sensor.stage, locale)
        : shared.askingCamera;
    guide = status;
  } else if (capture.justCaptured) {
    status = t.captured;
    guide = t.step[step];
    tone = "ok";
  } else if (capture.issue !== null) {
    status = shared.issue[capture.issue];
    guide = capture.issue === "none" ? t.step[step] : shared.issueHint[capture.issue];
    tone = capture.issue === "none" ? "neutral" : "warn";
  } else if (capture.wrongPose) {
    status = capture.tooFar ? t.tooFar : t.pose[step];
    guide = t.step[step];
    tone = capture.tooFar ? "warn" : "neutral";
  } else {
    status = t.capturing;
    guide = t.hold;
    tone = "ok";
  }

  const Arrow = step === "left" ? ArrowLeft : ArrowRight;

  return (
    <div className="flex flex-col gap-4" data-face-enroll={capture.result} data-enroll-step={step}>
      <SensorViewport
        stream={blocked || finished ? null : sensor.camera.stream}
        videoRef={videoRef}
        label={shared.sensor}
        status={status}
        tone={tone}
        busy={loading}
        progress={running || capture.result === "saved" ? progress : null}
        box={running ? capture.box : null}
        points={running ? capture.points : null}
      >
        {running && step !== "front" && !capture.justCaptured && (
          <div
            aria-hidden
            className={cn(
              "absolute inset-y-0 flex w-1/4 items-center",
              step === "left"
                ? "left-0 justify-start bg-linear-to-r from-brand-teal/20 to-transparent pl-3"
                : "right-0 justify-end bg-linear-to-l from-brand-teal/20 to-transparent pr-3",
            )}
          >
            <Arrow className="size-8 animate-pulse text-white drop-shadow-[0_0_10px_var(--color-brand-teal)] motion-reduce:animate-none tv:size-12" />
          </div>
        )}
        {capture.result === "saved" && (
          <div aria-hidden className="absolute inset-0 grid place-items-center bg-brand-teal/10">
            <ShieldCheck className="size-16 text-brand-teal drop-shadow-[0_0_18px_var(--color-brand-teal)]" />
          </div>
        )}
        {(blocked || (finished && capture.result !== "saved")) && (
          <div aria-hidden className="absolute inset-0 grid place-items-center">
            <ScanFace className="size-14 text-white/30" strokeWidth={1.25} />
          </div>
        )}
      </SensorViewport>

      <ol
        aria-label={t.stepOf(Math.min(capture.index + 1, total), total)}
        className="grid grid-cols-3 gap-2"
      >
        {ENROLL_STEPS.map((item, index) => {
          const done = index < capture.index;
          const current = index === capture.index && !finished;
          return (
            <li
              key={item}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-center text-caption font-semibold transition-colors",
                done && "bg-brand-teal/15 text-brand-teal",
                current && "bg-white/10 text-text-primary inset-ring inset-ring-white/20",
                !done && !current && "bg-white/5 text-text-secondary",
              )}
            >
              {done && <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={3} />}
              <span className="truncate">{t.stepShort[item]}</span>
            </li>
          );
        })}
      </ol>

      <p
        role={failed ? "alert" : undefined}
        className={cn(
          "min-h-12 text-center text-body font-semibold text-balance text-text-primary",
          failed && "text-danger",
        )}
      >
        {guide}
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
        {saved ? (
          <span ref={doneRef} className="contents">
            <FocusableButton
              focusKey="face-enroll:done"
              onClick={onDone}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              {t.done}
            </FocusableButton>
          </span>
        ) : (
          <>
            <FocusableButton
              focusKey="face-enroll:cancel"
              onClick={onCancel}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t.cancel}
            </FocusableButton>
            {failed && (
              <FocusableButton
                focusKey="face-enroll:retry"
                onClick={() => {
                  sensor.retry();
                  restart();
                }}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <RotateCcw aria-hidden />
                {finished ? t.again : shared.retry}
              </FocusableButton>
            )}
          </>
        )}
      </div>

      <p className="text-center text-caption text-text-secondary">{shared.privacy}</p>
    </div>
  );
}
