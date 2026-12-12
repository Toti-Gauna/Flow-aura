"use client";

import { Check, Delete, Hand, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { captureHands, onHandFrame } from "@/components/gestures/hand-bus";
import {
  startHandDetector,
  type HandCameraStage,
  type HandFrame,
} from "@/components/gestures/hand-camera";
import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import { hashSecret, PIN_ITERATIONS, verifySecret } from "@/lib/accounts/crypto";
import {
  biometricAttempts,
  loadBiometrics,
  recordBiometricFailure,
  resetBiometricAttempts,
  saveSigns,
  type AttemptStatus,
} from "@/lib/biometrics";
import {
  classifySign,
  encodeSigns,
  HAND_CONNECTIONS,
  SIGN_PASSWORD_MAX,
  SIGN_PASSWORD_MIN,
  SignReader,
  SIGNS,
  type Sign,
} from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { faceCopy } from "./copy";
import { SensorViewport, type SensorPoint, type SensorTone } from "./sensor-viewport";
import { useCameraStream } from "./use-camera-stream";

/**
 * Contraseña con señas: una secuencia de 3 a 6 formas de la mano (puño, paz, pulgar arriba…)
 * que se hacen frente a la cámara, una por una. Se guarda solo su hash (PBKDF2, como el PIN)
 * y solo en este dispositivo; al desbloquear no se muestra qué señas se leyeron. Comparte el
 * límite de intentos con la cara. Es comodidad, no más seguridad que el PIN (docs/BIOMETRICS.md).
 */

const copy = defineCopy({
  es: {
    sensor: "Sensor de manos",
    names: {
      fist: "Puño",
      one: "Uno",
      peace: "Paz",
      three: "Tres",
      four: "Cuatro",
      open: "Mano abierta",
      thumb: "Pulgar arriba",
      rock: "Rock",
      call: "Llamame",
      ele: "Ele",
      ok: "OK",
    } satisfies Record<Sign, string>,
    showHand: "Mostrá la mano",
    reading: "Leyendo seña",
    hold: "Sostené la seña",
    next: "Soltá y hacé la siguiente",
    loadingModel: "Cargando el sensor…",
    engineFailed: "No se pudo cargar el reconocimiento de manos.",
    unlockGuide: (count: number): string =>
      `Hacé tus ${count} señas, una por una. Sostené cada una un momento.`,
    checking: "Verificando…",
    statusChecking: "Verificando",
    passed: "¡Listo! Contraseña correcta.",
    statusPassed: "Verificado",
    wrong: "Esa no es la contraseña con señas de este perfil.",
    statusWrong: "No coincide",
    remaining: (count: number): string =>
      count === 1 ? "Te queda 1 intento." : `Te quedan ${count} intentos.`,
    locked: (seconds: number): string =>
      `Demasiados intentos. Probá de nuevo en ${seconds} s o entrá con el PIN.`,
    statusLocked: "Bloqueado",
    notEnrolled: "Este perfil no tiene una contraseña con señas en este dispositivo.",
    again: "Probar de nuevo",
    clear: "Empezar de nuevo",
    progress: (done: number, total: number): string => `${done} de ${total} señas`,
    enrollTitle: "Creá tu contraseña con señas",
    enrollGuide: `Hacé entre ${SIGN_PASSWORD_MIN} y ${SIGN_PASSWORD_MAX} señas, una por una, sosteniendo cada una un momento. Podés repetir una seña si en el medio soltás la mano.`,
    confirmTitle: "Repetila para confirmar",
    confirmGuide: "Hacé de nuevo la misma secuencia, en el mismo orden.",
    mismatch: "No es la misma secuencia. Probá de nuevo.",
    saved: "Contraseña con señas guardada en este dispositivo.",
    saveFailed: "No se pudo guardar en este dispositivo.",
    undo: "Borrar la última",
    continue: "Continuar",
    back: "Volver",
    cancel: "Cancelar",
    alphabet: "Señas disponibles",
    tip: "Elegí una secuencia que no sea obvia: quien te mire hacerla puede copiarla.",
  },
  en: {
    sensor: "Hand sensor",
    names: {
      fist: "Fist",
      one: "One",
      peace: "Peace",
      three: "Three",
      four: "Four",
      open: "Open hand",
      thumb: "Thumbs up",
      rock: "Rock",
      call: "Call me",
      ele: "L",
      ok: "OK",
    },
    showHand: "Show your hand",
    reading: "Reading sign",
    hold: "Hold the sign",
    next: "Release, then make the next one",
    loadingModel: "Loading the sensor…",
    engineFailed: "Hand recognition could not be loaded.",
    unlockGuide: (count) => `Make your ${count} signs, one at a time. Hold each for a moment.`,
    checking: "Checking…",
    statusChecking: "Checking",
    passed: "Done! Correct password.",
    statusPassed: "Verified",
    wrong: "That is not this profile's sign password.",
    statusWrong: "No match",
    remaining: (count) => (count === 1 ? "You have 1 try left." : `You have ${count} tries left.`),
    locked: (seconds) => `Too many tries. Try again in ${seconds} s or use the PIN.`,
    statusLocked: "Locked",
    notEnrolled: "This profile has no sign password on this device.",
    again: "Try again",
    clear: "Start over",
    progress: (done, total) => `${done} of ${total} signs`,
    enrollTitle: "Create your sign password",
    enrollGuide: `Make ${SIGN_PASSWORD_MIN} to ${SIGN_PASSWORD_MAX} signs, one at a time, holding each for a moment. You can repeat a sign if you release your hand in between.`,
    confirmTitle: "Repeat it to confirm",
    confirmGuide: "Make the same sequence again, in the same order.",
    mismatch: "That's not the same sequence. Try again.",
    saved: "Sign password saved on this device.",
    saveFailed: "It could not be saved on this device.",
    undo: "Remove the last one",
    continue: "Continue",
    back: "Back",
    cancel: "Cancel",
    alphabet: "Available signs",
    tip: "Pick a sequence that isn't obvious: anyone watching you make it can copy it.",
  },
});

/** Qué dedos se dibujan estirados: pulgar, índice, medio, anular, meñique. */
const GLYPH: Record<Sign, readonly [boolean, boolean, boolean, boolean, boolean]> = {
  fist: [false, false, false, false, false],
  one: [false, true, false, false, false],
  peace: [false, true, true, false, false],
  three: [false, true, true, true, false],
  four: [false, true, true, true, true],
  open: [true, true, true, true, true],
  thumb: [true, false, false, false, false],
  rock: [false, true, false, false, true],
  call: [true, false, false, false, true],
  ele: [true, true, false, false, false],
  ok: [false, false, true, true, true],
};

const FINGER_X = [15, 22.5, 30, 37.5] as const;
const FINGER_TOP = [9, 5, 8, 14] as const;

/** Una seña dibujada: la palma y cada dedo estirado o guardado. */
export function SignGlyph({ sign, className }: { sign: Sign; className?: string }) {
  const [thumb, ...fingers] = GLYPH[sign];
  return (
    <svg
      viewBox="0 0 48 56"
      aria-hidden
      className={cn("h-full w-auto", className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth={5.5}
    >
      <rect
        x={11}
        y={28}
        width={30}
        height={24}
        rx={8}
        fill="currentColor"
        stroke="none"
        opacity={0.28}
      />
      {fingers.map((up, i) =>
        sign === "ok" && i === 0 ? null : (
          <line
            key={i}
            x1={FINGER_X[i]}
            x2={FINGER_X[i]}
            y1={31}
            y2={up ? FINGER_TOP[i] : 25}
            opacity={up ? 1 : 0.5}
          />
        ),
      )}
      {sign === "ok" ? (
        // El pulgar y el índice se tocan: un círculo.
        <circle cx={10} cy={25} r={6.5} strokeWidth={4.5} />
      ) : (
        <line x1={10} y1={41} x2={thumb ? 2.5 : 8} y2={thumb ? 25 : 36} opacity={thumb ? 1 : 0.5} />
      )}
    </svg>
  );
}

interface Reading {
  /** Hay una mano a la vista. */
  hand: boolean;
  sign: Sign | null;
  progress: number;
  /** Ya contó: falta soltar. */
  waiting: boolean;
  points: SensorPoint[] | null;
}

const NO_READING: Reading = { hand: false, sign: null, progress: 0, waiting: false, points: null };

interface SignSensor {
  camera: ReturnType<typeof useCameraStream>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  reading: Reading;
  /** El reconocedor está listo y leyendo. */
  ready: boolean;
  failed: boolean;
  retry: () => void;
  /** Olvida la seña en curso (al borrar o empezar de nuevo). */
  resetReader: () => void;
}

/**
 * La cámara y el lector de señas. Si el control por gestos está prendido usa sus cuadros (y
 * toma las manos, para que una seña no navegue la app); si no, corre su propio reconocedor
 * sobre su propia imagen. `onSign` se llama con cada seña que cuenta.
 */
function useSignSensor(enabled: boolean, onSign: (sign: Sign) => void): SignSensor {
  const camera = useCameraStream(enabled);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [reader] = useState(() => new SignReader());
  const [reading, setReading] = useState<Reading>(NO_READING);
  const [engine, setEngine] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const onSignRef = useRef(onSign);
  useEffect(() => {
    onSignRef.current = onSign;
  });
  const { stream, shared } = camera;

  useEffect(() => {
    if (!enabled || !stream) return;
    let shown = "";
    const onFrame = ({ hands, world, gestures, t }: HandFrame) => {
      const hand = hands[0];
      const sign = hand ? classifySign(hand, world[0], gestures[0]) : null;
      const counted = reader.update(sign, t);
      const state = reader.state;
      const key = `${hand ? 1 : 0}:${state.sign}:${Math.round(state.progress * 20)}:${state.armed}`;
      // Los puntos cambian en cada cuadro: con mano a la vista se redibuja siempre.
      if (hand || key !== shown) {
        shown = key;
        setReading({
          hand: Boolean(hand),
          sign: state.sign,
          progress: state.progress,
          waiting: !state.armed,
          points: hand ? hand.map(({ x, y }) => ({ x, y })) : null,
        });
      }
      if (counted) onSignRef.current(counted);
    };

    if (shared) {
      // La cámara es la de los gestos: sus cuadros alcanzan, y mientras tanto no navegan.
      const release = captureHands();
      const off = onHandFrame(onFrame);
      return () => {
        off();
        release();
        reader.reset();
      };
    }

    let cancelled = false;
    let stop = () => {};
    const video = videoRef.current;
    if (!video) return;
    const onStage = (stage: HandCameraStage) => {
      if (!cancelled && stage.stage !== "camera") setEngine("loading");
    };
    startHandDetector(video, onFrame, onStage).then(
      (detector) => {
        if (cancelled) detector.stop();
        else {
          stop = detector.stop;
          setEngine("ready");
        }
      },
      () => {
        if (!cancelled) setEngine("failed");
      },
    );
    return () => {
      cancelled = true;
      stop();
      reader.reset();
    };
  }, [enabled, stream, shared, reader, attempt]);

  return {
    camera,
    videoRef,
    reading: enabled && stream ? reading : NO_READING,
    ready: Boolean(stream) && (shared || engine === "ready"),
    failed: !shared && engine === "failed",
    retry: () => {
      setEngine("loading");
      camera.retry();
      setAttempt((value) => value + 1);
    },
    resetReader: () => reader.reset(),
  };
}

/** Los casilleros de la secuencia: llenos los que ya se leyeron (sin decir cuáles). */
function Slots({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex justify-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-3.5 rounded-full transition-[background-color,box-shadow,transform] duration-200",
            i < done
              ? "bg-brand-teal shadow-[0_0_12px_rgb(0_221_179/0.7)]"
              : "bg-white/12 ring-1 ring-white/15",
            i === done && "scale-125 ring-brand-teal/60",
          )}
        />
      ))}
    </div>
  );
}

function sensorStatus(
  t: (typeof copy)["es"],
  reading: Reading,
): { status: string; tone: SensorTone } {
  if (!reading.hand) return { status: t.showHand, tone: "neutral" };
  if (reading.waiting) return { status: t.next, tone: "ok" };
  if (reading.sign) return { status: `${t.reading}: ${t.names[reading.sign]}`, tone: "ok" };
  return { status: t.hold, tone: "neutral" };
}

export interface SignUnlockProps {
  profileId: string;
  /** La secuencia coincidió. */
  onPass: () => void;
}

type UnlockPhase = "reading" | "checking" | "passed" | "wrong";

/**
 * Desbloqueo con la contraseña con señas. Falla cerrado: sin cámara, sin modelo o con una
 * secuencia distinta no pasa nadie; siempre queda el PIN. No muestra las señas leídas.
 */
export function SignUnlock({ profileId, onPass }: SignUnlockProps) {
  const t = useCopy(copy);
  const shared = useCopy(faceCopy);
  const [record] = useState(() => loadBiometrics(profileId).signs);
  const [attempts, setAttempts] = useState<AttemptStatus>(() => biometricAttempts(profileId));
  const [clock, setClock] = useState(() => Date.now());
  const [phase, setPhase] = useState<UnlockPhase>("reading");
  const [count, setCount] = useState(0);
  const sequence = useRef<Sign[]>([]);
  const locked = attempts.locked && attempts.lockedUntil > clock;
  const total = record?.length ?? 0;
  const onPassRef = useRef(onPass);
  useEffect(() => {
    onPassRef.current = onPass;
  });
  const passTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(passTimer.current), []);

  useEffect(() => {
    if (!attempts.locked) return;
    const timer = window.setInterval(() => setClock(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [attempts.locked]);

  const check = async (signs: readonly Sign[]) => {
    if (!record) return;
    setPhase("checking");
    const ok = await verifySecret(encodeSigns(signs), record.hash);
    sequence.current = [];
    if (ok) {
      resetBiometricAttempts(profileId);
      setPhase("passed");
      passTimer.current = window.setTimeout(() => onPassRef.current(), 550);
    } else {
      setAttempts(recordBiometricFailure(profileId));
      setClock(Date.now());
      setPhase("wrong");
    }
  };

  const sensor = useSignSensor(Boolean(record) && !locked && phase !== "passed", (sign) => {
    if (phase !== "reading" || !record) return;
    sequence.current = [...sequence.current, sign];
    setCount(sequence.current.length);
    if (sequence.current.length >= record.length) void check(sequence.current);
  });

  const restart = () => {
    sequence.current = [];
    sensor.resetReader();
    setCount(0);
    setPhase("reading");
  };

  const cameraError = sensor.camera.error;
  const blocked = !record || locked || cameraError !== null || sensor.failed;
  const loading = !blocked && !sensor.ready;

  let status: string;
  let tone: SensorTone = "neutral";
  let guide: string;
  let detail: string | null = null;
  if (!record) {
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
  } else if (sensor.failed) {
    status = t.statusWrong;
    guide = t.engineFailed;
    tone = "error";
  } else if (loading) {
    status = sensor.camera.status === "ready" ? t.loadingModel : shared.askingCamera;
    guide = status;
  } else if (phase === "passed") {
    status = t.statusPassed;
    guide = t.passed;
    tone = "ok";
  } else if (phase === "wrong") {
    status = t.statusWrong;
    guide = t.wrong;
    detail = attempts.remaining > 0 ? t.remaining(attempts.remaining) : null;
    tone = "error";
  } else if (phase === "checking") {
    status = t.statusChecking;
    guide = t.checking;
    tone = "ok";
  } else {
    ({ status, tone } = sensorStatus(t, sensor.reading));
    // Al desbloquear no se nombra la seña leída: solo que se está leyendo una.
    if (sensor.reading.sign && !sensor.reading.waiting) status = t.reading;
    guide = t.unlockGuide(total);
  }

  const reading = phase === "reading" && !blocked && !loading;

  return (
    <div className="flex flex-col gap-4" data-sign-unlock={phase}>
      <SensorViewport
        stream={blocked ? null : sensor.camera.stream}
        videoRef={sensor.videoRef}
        label={t.sensor}
        status={status}
        tone={tone}
        busy={loading || phase === "checking"}
        progress={reading && sensor.reading.sign ? sensor.reading.progress : null}
        points={reading ? sensor.reading.points : null}
        segments={HAND_CONNECTIONS}
      >
        {phase === "passed" && (
          <div aria-hidden className="absolute inset-0 grid place-items-center bg-brand-teal/10">
            <ShieldCheck className="size-16 text-brand-teal drop-shadow-[0_0_18px_var(--color-brand-teal)]" />
          </div>
        )}
        {blocked && (
          <div aria-hidden className="absolute inset-0 grid place-items-center">
            <Hand className="size-14 text-white/30" strokeWidth={1.25} />
          </div>
        )}
      </SensorViewport>

      {record && !blocked && <Slots done={count} total={total} label={t.progress(count, total)} />}

      <div className="flex min-h-12 flex-col items-center justify-center gap-1 text-center">
        <p
          role={phase === "wrong" || blocked ? "alert" : undefined}
          className={cn(
            "text-body font-semibold text-balance text-text-primary",
            phase === "wrong" && "text-danger",
          )}
        >
          {guide}
        </p>
        {detail && <p className="text-caption text-text-secondary">{detail}</p>}
      </div>

      <div className="flex justify-center gap-2">
        {phase === "wrong" && !locked && (
          <FocusableButton
            focusKey="sign-unlock:retry"
            onClick={restart}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <RotateCcw aria-hidden />
            {t.again}
          </FocusableButton>
        )}
        {phase === "reading" && count > 0 && !blocked && (
          <FocusableButton
            focusKey="sign-unlock:clear"
            onClick={restart}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <RotateCcw aria-hidden />
            {t.clear}
          </FocusableButton>
        )}
        {!locked && record && (cameraError !== null || sensor.failed) && (
          <FocusableButton
            focusKey="sign-unlock:camera"
            onClick={sensor.retry}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <RotateCcw aria-hidden />
            {shared.retry}
          </FocusableButton>
        )}
      </div>
    </div>
  );
}

export interface SignEnrollProps {
  profileId: string;
  onDone: () => void;
  onCancel: () => void;
}

type EnrollPhase = "first" | "confirm" | "saving" | "saved" | "error";

/**
 * Registro de la contraseña con señas: se hace la secuencia, se repite para confirmar y se
 * guarda su hash en este dispositivo. Acá sí se ven las señas leídas (es quien la crea).
 */
export function SignEnroll({ profileId, onDone, onCancel }: SignEnrollProps) {
  const t = useCopy(copy);
  const shared = useCopy(faceCopy);
  const [phase, setPhase] = useState<EnrollPhase>("first");
  const [first, setFirst] = useState<Sign[]>([]);
  const [second, setSecond] = useState<Sign[]>([]);
  const [mismatch, setMismatch] = useState(false);

  const save = async (signs: readonly Sign[]) => {
    setPhase("saving");
    try {
      const hash = await hashSecret(encodeSigns(signs), PIN_ITERATIONS);
      if (!saveSigns(profileId, { hash, length: signs.length })) throw new Error("storage");
      resetBiometricAttempts(profileId);
      setPhase("saved");
    } catch {
      setPhase("error");
    }
  };

  const sensor = useSignSensor(phase === "first" || phase === "confirm", (sign) => {
    if (phase === "first") {
      if (first.length < SIGN_PASSWORD_MAX) setFirst([...first, sign]);
      return;
    }
    if (phase !== "confirm") return;
    const next = [...second, sign];
    setMismatch(false);
    if (next.length < first.length) {
      setSecond(next);
    } else if (encodeSigns(next) === encodeSigns(first)) {
      setSecond(next);
      void save(next);
    } else {
      setSecond([]);
      setMismatch(true);
    }
  });

  const confirming = phase === "confirm";
  const active = phase === "first" || confirming;
  const cameraError = sensor.camera.error;
  const blocked = cameraError !== null || sensor.failed;
  const loading = active && !blocked && !sensor.ready;
  const current = confirming ? second : first;

  let status: string;
  let tone: SensorTone = "neutral";
  if (cameraError) {
    status = shared.noCamera;
    tone = "warn";
  } else if (sensor.failed) {
    status = t.statusWrong;
    tone = "error";
  } else if (loading) {
    status = sensor.camera.status === "ready" ? t.loadingModel : shared.askingCamera;
  } else if (phase === "saved") {
    status = t.statusPassed;
    tone = "ok";
  } else {
    ({ status, tone } = sensorStatus(t, sensor.reading));
  }

  const title = confirming ? t.confirmTitle : t.enrollTitle;
  let guide = confirming ? t.confirmGuide : t.enrollGuide;
  if (cameraError)
    guide = cameraError === "denied" ? shared.cameraDenied : shared.cameraUnavailable;
  else if (sensor.failed) guide = t.engineFailed;
  else if (phase === "saved") guide = t.saved;
  else if (phase === "error") guide = t.saveFailed;
  else if (mismatch) guide = t.mismatch;

  return (
    <div className="flex flex-col gap-4" data-sign-enroll={phase}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] sm:items-start">
        <SensorViewport
          stream={blocked || !active ? null : sensor.camera.stream}
          videoRef={sensor.videoRef}
          label={t.sensor}
          status={status}
          tone={tone}
          busy={loading || phase === "saving"}
          progress={active && sensor.reading.sign ? sensor.reading.progress : null}
          points={active ? sensor.reading.points : null}
          segments={HAND_CONNECTIONS}
        >
          {phase === "saved" && (
            <div aria-hidden className="absolute inset-0 grid place-items-center bg-brand-teal/10">
              <ShieldCheck className="size-16 text-brand-teal drop-shadow-[0_0_18px_var(--color-brand-teal)]" />
            </div>
          )}
        </SensorViewport>

        <div className="flex flex-col gap-2">
          <p className="text-caption font-semibold tracking-wide text-text-secondary uppercase">
            {t.alphabet}
          </p>
          <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-3">
            {SIGNS.map((sign) => {
              const live = active && sensor.reading.sign === sign;
              return (
                <li
                  key={sign}
                  data-live={live}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[0.6875rem] leading-tight text-text-secondary ring-1 ring-white/8 transition-colors",
                    live
                      ? "bg-brand-teal/15 text-brand-teal ring-brand-teal/50"
                      : "bg-white/[0.04]",
                  )}
                >
                  <span className="h-8">
                    <SignGlyph sign={sign} />
                  </span>
                  {t.names[sign]}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="flex flex-col gap-1 text-center sm:text-left">
        <p className="font-display text-lead font-semibold">{title}</p>
        <p
          role={mismatch || phase === "error" || blocked ? "alert" : "status"}
          className={cn(
            "text-body text-pretty text-text-secondary",
            (mismatch || phase === "error") && "text-danger",
          )}
        >
          {guide}
        </p>
      </div>

      {/* La secuencia: en el registro se ve; al confirmar, solo cuántas van. */}
      {confirming || phase === "saving" || phase === "saved" ? (
        <Slots
          done={phase === "confirm" ? second.length : first.length}
          total={first.length}
          label={t.progress(second.length, first.length)}
        />
      ) : (
        <ol
          aria-label={t.progress(current.length, SIGN_PASSWORD_MAX)}
          className="flex min-h-14 flex-wrap items-center justify-center gap-2 sm:justify-start"
        >
          {Array.from({ length: SIGN_PASSWORD_MAX }, (_, i) => {
            const sign = first[i];
            return (
              <li
                key={i}
                title={sign ? t.names[sign] : undefined}
                className={cn(
                  "grid size-13 place-items-center rounded-xl ring-1",
                  sign
                    ? "bg-brand-teal/12 text-brand-teal ring-brand-teal/40"
                    : i < SIGN_PASSWORD_MIN
                      ? "bg-white/[0.04] ring-white/20"
                      : "ring-dashed bg-transparent ring-white/8",
                )}
              >
                {sign ? (
                  <span className="h-9">
                    <SignGlyph sign={sign} />
                  </span>
                ) : (
                  <span className="text-caption text-text-secondary tabular-nums">{i + 1}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {phase === "first" && <p className="text-caption text-text-secondary">{t.tip}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        {phase === "saved" ? (
          <FocusableButton
            focusKey="sign-enroll:done"
            onClick={onDone}
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            <Check aria-hidden />
            {t.continue}
          </FocusableButton>
        ) : (
          <>
            <FocusableButton
              focusKey="sign-enroll:cancel"
              onClick={onCancel}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t.cancel}
            </FocusableButton>
            {blocked && (
              <FocusableButton
                focusKey="sign-enroll:camera"
                onClick={sensor.retry}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <RotateCcw aria-hidden />
                {shared.retry}
              </FocusableButton>
            )}
            {phase === "first" && first.length > 0 && (
              <FocusableButton
                focusKey="sign-enroll:undo"
                onClick={() => {
                  sensor.resetReader();
                  setFirst(first.slice(0, -1));
                }}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <Delete aria-hidden />
                {t.undo}
              </FocusableButton>
            )}
            {(confirming || phase === "error") && (
              <FocusableButton
                focusKey="sign-enroll:back"
                onClick={() => {
                  sensor.resetReader();
                  setFirst([]);
                  setSecond([]);
                  setMismatch(false);
                  setPhase("first");
                }}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <RotateCcw aria-hidden />
                {t.clear}
              </FocusableButton>
            )}
            {phase === "first" && (
              <FocusableButton
                focusKey="sign-enroll:next"
                disabled={first.length < SIGN_PASSWORD_MIN}
                onClick={() => {
                  sensor.resetReader();
                  setSecond([]);
                  setPhase("confirm");
                }}
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                {t.continue}
              </FocusableButton>
            )}
          </>
        )}
      </div>
    </div>
  );
}
