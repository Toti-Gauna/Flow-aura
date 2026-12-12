"use client";

import { ArrowLeft, ArrowRight, KeyRound, RotateCcw, ScanFace, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, setFocus } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import {
  assessFace,
  biometricAttempts,
  countsAsAttempt,
  createVerification,
  estimateYaw,
  loadBiometrics,
  matchDescriptor,
  pickDirection,
  recordBiometricFailure,
  resetBiometricAttempts,
  stepVerification,
  UNLOCK_LIMITS,
  verificationProgress,
  type AttemptStatus,
  type FaceBox,
  type FaceIssue,
  type LivenessPhase,
  type Point,
  type TurnDirection,
  type VerifyFailure,
} from "@/lib/biometrics";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { engineStageLabel, faceCopy } from "./copy";
import { measureBrightness } from "./face-engine";
import { SensorViewport, type SensorTone } from "./sensor-viewport";
import { debugAttributes, testYawOverride } from "./test-hook";
import { startFaceLoop, useFaceSensor } from "./use-face-sensor";

const copy = defineCopy({
  es: {
    lookFront: "Mirá de frente a la cámara",
    turn: {
      left: "Girá despacio la cabeza hacia tu izquierda",
      right: "Girá despacio la cabeza hacia tu derecha",
    },
    comeBack: "Ahora volvé a mirar de frente",
    welcome: "¡Listo! Sos vos.",
    statusTurn: { left: "Girá a la izquierda", right: "Girá a la derecha" },
    statusReturn: "Volvé al centro",
    statusVerifying: "Verificando identidad",
    statusPassed: "Identidad verificada",
    statusFailed: "No verificado",
    statusLocked: "Bloqueado",
    failure: {
      "no-match": "No coincide con la cara registrada en este perfil.",
      "no-face": "No vi ninguna cara.",
      timeout: "Se acabó el tiempo sin completar la prueba.",
      "wrong-direction": "Giraste para el otro lado.",
      "face-lost": "Te perdí de vista en medio de la prueba.",
    } satisfies Record<VerifyFailure, string>,
    remaining: (count: number): string =>
      count === 1 ? "Te queda 1 intento." : `Te quedan ${count} intentos.`,
    locked: (seconds: number): string =>
      `Demasiados intentos. Probá de nuevo en ${seconds} s o entrá con el PIN.`,
    notEnrolled: "Este perfil no tiene una cara registrada en este dispositivo.",
    usePin: "Usar el PIN",
    again: "Probar de nuevo",
  },
  en: {
    lookFront: "Look straight at the camera",
    turn: {
      left: "Slowly turn your head to your left",
      right: "Slowly turn your head to your right",
    },
    comeBack: "Now look straight ahead again",
    welcome: "Done! It's you.",
    statusTurn: { left: "Turn left", right: "Turn right" },
    statusReturn: "Back to centre",
    statusVerifying: "Verifying identity",
    statusPassed: "Identity verified",
    statusFailed: "Not verified",
    statusLocked: "Locked",
    failure: {
      "no-match": "It doesn't match the face enrolled for this profile.",
      "no-face": "I didn't see a face.",
      timeout: "Time ran out before the check was completed.",
      "wrong-direction": "You turned the other way.",
      "face-lost": "I lost sight of you in the middle of the check.",
    },
    remaining: (count) => (count === 1 ? "You have 1 try left." : `You have ${count} tries left.`),
    locked: (seconds) => `Too many tries. Try again in ${seconds} s or use the PIN.`,
    notEnrolled: "This profile has no face enrolled on this device.",
    usePin: "Use the PIN",
    again: "Try again",
  },
});

interface Scan {
  outcome: "pending" | "passed" | "failed";
  phase: LivenessPhase;
  direction: TurnDirection;
  failure: VerifyFailure | null;
  issue: FaceIssue | null;
  progress: number;
  box: FaceBox | null;
  points: Point[] | null;
  /** Solo para diagnóstico fuera de producción. */
  distance: number | null;
  yaw: number | null;
}

const IDLE_SCAN: Scan = {
  outcome: "pending",
  phase: "centre",
  direction: "left",
  failure: null,
  issue: "none",
  progress: 0,
  box: null,
  points: null,
  distance: null,
  yaw: null,
};

/** Cuánto se muestra "Identidad verificada" antes de entrar (ms). */
const PASS_DELAY_MS = 550;
/** Cada cuántos cuadros se mide la luz. */
const BRIGHTNESS_EVERY = 6;

export interface FaceUnlockProps {
  profileId: string;
  /** La cara coincidió y pasó la prueba de vida. */
  onPass: () => void;
  /** La persona prefiere (o necesita) el PIN. */
  onFallback: () => void;
}

/**
 * Desbloqueo de un perfil con la cara: prende la cámara, busca la cara registrada en este
 * dispositivo, pide girar la cabeza (prueba de vida) y recién entonces llama a `onPass`.
 * Falla cerrado: sin cámara, sin modelo, sin coincidencia o sin giro no pasa nadie, y siempre
 * queda el PIN. Cinco intentos fallidos hacen esperar un minuto.
 */
export function FaceUnlock({ profileId, onPass, onFallback }: FaceUnlockProps) {
  const t = useCopy(copy);
  const shared = useCopy(faceCopy);
  const locale = useLocale();
  const tv = useDeviceTier() === "tv";
  const [attempts, setAttempts] = useState<AttemptStatus>(() => biometricAttempts(profileId));
  const [clock, setClock] = useState(() => Date.now());
  const [round, setRound] = useState(0);
  const [scan, setScan] = useState<Scan>(IDLE_SCAN);
  const locked = attempts.locked && attempts.lockedUntil > clock;
  const enrolled = loadBiometrics(profileId).face !== undefined;
  const sensor = useFaceSensor(enrolled && !locked);
  const { engine, videoRef, ready } = sensor;
  const onPassRef = useRef(onPass);
  useEffect(() => {
    onPassRef.current = onPass;
  });

  useEffect(() => {
    if (tv) void setFocus("face-unlock:pin");
  }, [tv]);

  // Cuenta regresiva del bloqueo.
  useEffect(() => {
    if (!attempts.locked) return;
    const timer = window.setInterval(() => setClock(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [attempts.locked]);

  useEffect(() => {
    if (!engine || !ready) return;
    const descriptors = loadBiometrics(profileId).face?.descriptors ?? [];
    if (descriptors.length === 0) return;

    let state = createVerification(pickDirection(), performance.now());
    let frame = 0;
    let brightness: number | null = null;
    let passTimer = 0;
    const probe = document.createElement("canvas");

    const stop = startFaceLoop(
      () => videoRef.current,
      engine,
      (detection, now, video) => {
        if (frame % BRIGHTNESS_EVERY === 0) brightness = measureBrightness(video, probe);
        frame += 1;
        const issue = assessFace(
          {
            box: detection?.box ?? null,
            others: detection?.others,
            score: detection?.score,
            brightness,
          },
          UNLOCK_LIMITS,
        );
        let yaw: number | null = null;
        let distance: number | null = null;
        if (detection && issue === null) {
          yaw = testYawOverride() ?? estimateYaw(detection.landmarks);
          distance = matchDescriptor(detection.descriptor, descriptors).distance;
        }
        state = stepVerification(
          state,
          yaw !== null && distance !== null ? { yaw, distance } : null,
          now,
        );

        setScan({
          outcome: state.outcome,
          phase: state.liveness.phase,
          direction: state.liveness.direction,
          failure: state.failure,
          issue,
          progress: verificationProgress(state),
          box: detection?.box ?? null,
          points: detection?.landmarks ?? null,
          distance,
          yaw,
        });

        if (state.outcome === "passed") {
          stop();
          resetBiometricAttempts(profileId);
          passTimer = window.setTimeout(() => onPassRef.current(), PASS_DELAY_MS);
        } else if (state.outcome === "failed") {
          stop();
          if (countsAsAttempt(state)) {
            setAttempts(recordBiometricFailure(profileId));
            setClock(Date.now());
          }
        }
      },
    );
    return () => {
      stop();
      window.clearTimeout(passTimer);
    };
  }, [engine, ready, videoRef, profileId, round]);

  const retry = () => {
    setScan(IDLE_SCAN);
    setRound((value) => value + 1);
  };

  // ── Qué se muestra ────────────────────────────────────────────────────────
  const cameraError = sensor.camera.error;
  const loading = enrolled && !locked && !cameraError && !sensor.engineFailed && !ready;
  const blocked = !enrolled || locked || cameraError !== null || sensor.engineFailed;
  const running = !blocked && !loading && scan.outcome === "pending";
  const turnPhase = running && scan.phase === "turn";

  let status: string;
  let tone: SensorTone = "neutral";
  let guide: string;
  let detail: string | null = null;

  if (!enrolled) {
    status = shared.noCamera;
    guide = t.notEnrolled;
    tone = "warn";
  } else if (locked) {
    status = t.statusLocked;
    guide = t.locked(Math.max(1, Math.ceil((attempts.lockedUntil - clock) / 1000)));
    tone = "error";
  } else if (cameraError) {
    status = shared.noCamera;
    guide = cameraError === "denied" ? shared.cameraDenied : shared.cameraUnavailable;
    tone = "warn";
  } else if (sensor.engineFailed) {
    status = t.statusFailed;
    guide = shared.engineFailed;
    tone = "error";
  } else if (loading) {
    status =
      sensor.camera.status === "ready"
        ? engineStageLabel(sensor.stage, locale)
        : shared.askingCamera;
    guide = status;
  } else if (scan.outcome === "passed") {
    status = t.statusPassed;
    guide = t.welcome;
    tone = "ok";
  } else if (scan.outcome === "failed") {
    status = t.statusFailed;
    guide = t.failure[scan.failure ?? "timeout"];
    detail = attempts.remaining > 0 ? t.remaining(attempts.remaining) : null;
    tone = "error";
  } else if (scan.issue !== null) {
    status = shared.issue[scan.issue];
    guide = scan.issue === "none" ? t.lookFront : shared.issueHint[scan.issue];
    tone = scan.issue === "none" ? "neutral" : "warn";
  } else if (scan.phase === "turn") {
    status = t.statusTurn[scan.direction];
    guide = t.turn[scan.direction];
    tone = "ok";
  } else if (scan.phase === "return") {
    status = t.statusReturn;
    guide = t.comeBack;
    tone = "ok";
  } else {
    status = scan.progress > 0 ? t.statusVerifying : shared.detected;
    guide = t.lookFront;
    tone = "ok";
  }

  const canRetry =
    (scan.outcome === "failed" && !locked && enrolled) ||
    (!locked && (cameraError !== null || sensor.engineFailed));
  // En el espejo, la izquierda de la persona es la izquierda de la pantalla.
  const Arrow = scan.direction === "left" ? ArrowLeft : ArrowRight;

  return (
    <div
      className="flex flex-col gap-4"
      data-face-unlock={scan.outcome}
      data-liveness-phase={running ? scan.phase : undefined}
      data-liveness-direction={running ? scan.direction : undefined}
      {...debugAttributes({
        distance: scan.distance === null ? null : scan.distance.toFixed(4),
        yaw: scan.yaw === null ? null : scan.yaw.toFixed(3),
        failure: scan.failure,
      })}
    >
      <SensorViewport
        stream={blocked ? null : sensor.camera.stream}
        videoRef={videoRef}
        label={shared.sensor}
        status={status}
        tone={tone}
        busy={loading}
        progress={running || scan.outcome === "passed" ? scan.progress : null}
        box={running || scan.outcome === "passed" ? scan.box : null}
        points={running ? scan.points : null}
      >
        {turnPhase && (
          <div
            aria-hidden
            className={cn(
              "absolute inset-y-0 flex w-1/3 items-center",
              scan.direction === "left"
                ? "left-0 justify-start bg-linear-to-r from-brand-teal/25 to-transparent pl-3"
                : "right-0 justify-end bg-linear-to-l from-brand-teal/25 to-transparent pr-3",
            )}
          >
            <Arrow className="size-10 animate-pulse text-white drop-shadow-[0_0_10px_var(--color-brand-teal)] motion-reduce:animate-none tv:size-14" />
          </div>
        )}
        {scan.outcome === "passed" && (
          <div aria-hidden className="absolute inset-0 grid place-items-center bg-brand-teal/10">
            <ShieldCheck className="size-16 text-brand-teal drop-shadow-[0_0_18px_var(--color-brand-teal)]" />
          </div>
        )}
        {blocked && (
          <div aria-hidden className="absolute inset-0 grid place-items-center">
            <ScanFace className="size-14 text-white/30" strokeWidth={1.25} />
          </div>
        )}
      </SensorViewport>

      <div className="flex min-h-14 flex-col items-center justify-center gap-1 text-center">
        <p
          role={scan.outcome === "failed" || blocked ? "alert" : undefined}
          className={cn(
            "text-body font-semibold text-balance text-text-primary",
            scan.outcome === "failed" && "text-danger",
          )}
        >
          {guide}
        </p>
        {detail && <p className="text-caption text-text-secondary">{detail}</p>}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
        <FocusableButton
          focusKey="face-unlock:pin"
          onClick={onFallback}
          className={buttonVariants({
            variant: blocked || scan.outcome === "failed" ? "primary" : "secondary",
            size: "sm",
          })}
        >
          <KeyRound aria-hidden />
          {t.usePin}
        </FocusableButton>
        {canRetry && (
          <FocusableButton
            focusKey="face-unlock:retry"
            onClick={() => {
              sensor.retry();
              retry();
            }}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <RotateCcw aria-hidden />
            {scan.outcome === "failed" ? t.again : shared.retry}
          </FocusableButton>
        )}
      </div>

      <p className="text-center text-caption text-text-secondary">{shared.privacy}</p>
    </div>
  );
}
