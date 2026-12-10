"use client";

import {
  ArrowLeft,
  Brush,
  Camera,
  Circle,
  Eraser,
  Hand,
  Loader2,
  Music,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusContext, setFocus, useFocusable } from "@/components/tv";
import { focusGlow } from "@/components/ui/focus";
import { remoteAction, useDeviceTier } from "@/lib/device";
import {
  GestureTracker,
  saveGesturePrefs,
  useGesturePrefs,
  type GestureView,
} from "@/lib/gestures";
import {
  AuraField,
  BubbleField,
  PAINT_COLORS,
  PaintBoard,
  toScreenHands,
  voiceGain,
  type PaintColor,
  type SandboxActivity,
  type ScreenHand,
} from "@/lib/gestures/sandbox";
import { defineCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

import { CameraView } from "../camera-view";
import { gestureCopy } from "../copy";
import { GestureDemo, HoldRing } from "../hand-art";
import { captureHands, onHandFrame, requestCamera, useCamera } from "../hand-bus";
import type { HandFrame } from "../hand-camera";
import { SandboxAudio } from "./audio";
import {
  drawAura,
  drawBubbles,
  drawPaint,
  drawSound,
  voiceOf,
  type Burst,
  type VoiceView,
} from "./draw";

const ACTIVITY_ICON: Record<SandboxActivity, ReactNode> = {
  paint: <Brush aria-hidden className="size-5" />,
  bubbles: <Circle aria-hidden className="size-5" />,
  aura: <Sparkles aria-hidden className="size-5" />,
  sound: <Music aria-hidden className="size-5" />,
};
const ACTIVITIES = Object.keys(ACTIVITY_ICON) as SandboxActivity[];

type ActivityText = Record<SandboxActivity, { label: string; hint: string }>;

const copy = defineCopy({
  es: {
    activities: {
      paint: {
        label: "Pintar",
        hint: "Hacé la pinza para pintar en el aire. Aplaudí para borrar.",
      },
      bubbles: {
        label: "Burbujas",
        hint: "Reventalas con la punta de los dedos. Seguidas suman combo.",
      },
      aura: {
        label: "Aura",
        hint: "Con la mano abierta las apartás; con la pinza las atraés y giran.",
      },
      sound: {
        label: "Sonido",
        hint: "Subí y bajá la mano para cambiar la nota. Una voz por mano; el puño calla.",
      },
    } satisfies ActivityText,
    /** Los colores de `PAINT_COLORS`, en el mismo orden. */
    colors: ["Turquesa", "Cian", "Violeta", "Magenta", "Ámbar", "Blanco"],
    leave: "Salir",
    title: "Jugá con las manos",
    games: "Juegos",
    combo: "Combo",
    best: "Récord",
    holdToLeave: "Puño quieto 1 s: salir.",
    color: "Color",
    rainbow: "Arcoíris",
    clear: "Borrar",
    soundOn: "Sonido activado",
    soundOff: "Activar sonido",
    viewLabel: "Qué se ve",
    camera: "Cámara + mano",
    hand: "Solo la mano",
    promptTitle: "Prendé la cámara",
    promptText: "Para jugar, la cámara tiene que ver tus manos. Todo corre en este dispositivo.",
    turningOn: "Prendiendo…",
    turnOn: "Prender la cámara",
  },
  en: {
    activities: {
      paint: { label: "Paint", hint: "Pinch to paint in the air. Clap to clear." },
      bubbles: {
        label: "Bubbles",
        hint: "Pop them with your fingertips. Pop them in a row for a combo.",
      },
      aura: {
        label: "Aura",
        hint: "An open hand pushes them away; a pinch pulls them in and spins them.",
      },
      sound: {
        label: "Sound",
        hint: "Raise and lower your hand to change the note. One voice per hand; a fist goes quiet.",
      },
    },
    colors: ["Teal", "Cyan", "Violet", "Magenta", "Amber", "White"],
    leave: "Leave",
    title: "Play with your hands",
    games: "Games",
    combo: "Combo",
    best: "Best",
    holdToLeave: "Hold a fist 1 s: leave.",
    color: "Color",
    rainbow: "Rainbow",
    clear: "Clear",
    soundOn: "Sound on",
    soundOff: "Turn sound on",
    viewLabel: "What you see",
    camera: "Camera + hand",
    hand: "Hand only",
    promptTitle: "Turn on the camera",
    promptText: "To play, the camera needs to see your hands. Everything runs on this device.",
    turningOn: "Turning on…",
    turnOn: "Turn on the camera",
  },
});

function colorName(color: string, locale: Locale): string {
  return copy[locale].colors[PAINT_COLORS.indexOf(color)] ?? color;
}

const BEST_KEY = "flow-aura:sandbox:bubbles-best";

function readBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

/**
 * Sandbox de gestos: juguetes para las manos a pantalla completa (pintar en el aire,
 * reventar burbujas, mover un aura de partículas y tocar música como un theremin). Usa la
 * cámara del control por gestos y "toma" las manos mientras está abierto (no navegan). Se
 * sale con el botón, con Escape/Back o con el puño quieto un segundo.
 */
export function GestureSandbox() {
  const router = useRouter();
  const reduce = usePrefersReducedMotion();
  const tv = useDeviceTier() === "tv";
  const locale = useLocale();
  const t = copy[locale];
  const { status } = useCamera();
  const prefs = useGesturePrefs();
  const [activity, setActivity] = useState<SandboxActivity>("paint");
  const [color, setColor] = useState<PaintColor>("rainbow");
  const [sound, setSound] = useState(false);
  const [score, setScore] = useState({ score: 0, combo: 0, best: 0 });
  const [hold, setHold] = useState(0);
  const [handsSeen, setHandsSeen] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audio = useRef<SandboxAudio | null>(null);
  const board = useRef(new PaintBoard());
  const { ref: boundaryRef, focusKey } = useFocusable<HTMLDivElement>({
    focusKey: "gesture-sandbox",
    focusable: tv,
    isFocusBoundary: true,
    trackChildren: false,
  });

  const leave = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.push("/home");
  }, [router]);

  // Mientras está abierto, las manos son del sandbox.
  useEffect(() => captureHands(), []);

  // En la TV el foco entra al sandbox: al botón de la cámara o a los juegos.
  const on = status === "on";
  useEffect(() => {
    if (tv) void setFocus(on ? "sandbox:paint" : "sandbox:camera");
  }, [tv, on]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || remoteAction(event) !== "back") return;
      event.preventDefault();
      leave();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [leave]);

  useEffect(() => {
    board.current.color = color;
  }, [color]);

  useEffect(() => {
    if (!sound) return;
    const next = new SandboxAudio();
    audio.current = next;
    void next.resume();
    return () => {
      audio.current = null;
      next.close();
    };
  }, [sound]);

  // El juego: cada cuadro de la cámara actualiza el estado; cada cuadro de pantalla dibuja.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bubbles.resize(width, height);
      aura.resize(width, height);
    };
    const bubbles = new BubbleField(width, height);
    const aura = new AuraField(width, height, tv ? 320 : 640);
    const exit = new GestureTracker();
    let latest: HandFrame | null = null;
    let hands: ScreenHand[] = [];
    let bursts: Burst[] = [];
    let voices: VoiceView[] = [];
    let last = performance.now();
    let frame = 0;
    let shown = { hold: 0, hands: 0, score: -1, combo: -1 };
    resize();
    window.addEventListener("resize", resize);
    const best = readBest();

    const unsubscribe = onHandFrame((next) => {
      latest = next;
      hands = toScreenHands(next.hands, next.aspect, width, height);
      // El puño quieto un segundo sale (como "volver" en el resto de la app).
      if (exit.update(next.hands, next.t, next.aspect).some((event) => event.type === "back")) {
        leave();
      }
      const holdNow = Math.round(exit.state.hold * 20) / 20;
      if (holdNow !== shown.hold || hands.length !== shown.hands) {
        shown = { ...shown, hold: holdNow, hands: hands.length };
        setHold(holdNow);
        setHandsSeen(hands.length);
      }
      if (activity === "paint" && board.current.update(hands, next.t, width) === "clear") {
        audio.current?.pop(40);
      }
    });

    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const visible = latest && t - latest.t < 400 ? hands : [];
      if (activity === "paint") drawPaint(ctx, board.current, visible, width, height, t);
      else if (activity === "bubbles") {
        const pops = bubbles.step(dt, t, visible);
        pops.forEach((pop) => audio.current?.pop(pop.r));
        bursts = [
          ...bursts.filter((burst) => t - burst.t0 < 420),
          ...pops.map((pop) => ({ ...pop, t0: t })),
        ];
        drawBubbles(ctx, bubbles, bursts, visible, width, height, t);
        if (bubbles.score !== shown.score || bubbles.combo !== shown.combo) {
          shown = { ...shown, score: bubbles.score, combo: bubbles.combo };
          const record = Math.max(best, bubbles.score);
          if (record > best) {
            try {
              window.localStorage.setItem(BEST_KEY, String(record));
            } catch {
              // Sin almacenamiento, el récord dura la sesión.
            }
          }
          setScore({ score: bubbles.score, combo: bubbles.combo, best: record });
        }
      } else if (activity === "aura") {
        aura.step(dt, t, visible);
        drawAura(ctx, aura, visible, width, height);
      } else {
        voices = visible.slice(0, 2).map((hand) => voiceOf(hand, height, voiceGain(hand.pose)));
        voices.forEach((voice, i) =>
          audio.current?.voice(i, voice.note, voice.gain, voice.x / Math.max(1, width)),
        );
        for (let i = voices.length; i < 2; i++) audio.current?.voice(i, 0, 0, 0);
        drawSound(ctx, voices, width, height, t, locale);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      window.removeEventListener("resize", resize);
      audio.current?.silence();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [activity, leave, locale, tv]);

  const view = prefs.view;
  const setView = (next: GestureView) => saveGesturePrefs({ view: next });

  return (
    <div
      data-gesture-ui
      className="fixed inset-0 z-[120] flex flex-col overflow-hidden bg-[#030809] text-text-primary"
    >
      <CameraView
        showVideo={on && view === "camera"}
        skeleton={on}
        className={cn("absolute inset-0", on && view === "camera" && "opacity-55")}
      />
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />

      <FocusContext.Provider value={focusKey}>
        <div ref={boundaryRef} className="relative flex min-h-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center gap-3 bg-linear-to-b from-black/80 to-transparent px-[max(1rem,var(--safe-x))] pt-[max(0.75rem,env(safe-area-inset-top),var(--safe-y))] pb-6">
            <FocusableButton
              focusKey="sandbox:leave"
              remember={false}
              onClick={leave}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full bg-black/50 px-4 text-body font-semibold ring-1 ring-white/15 backdrop-blur hover:bg-white/10",
                focusGlow,
              )}
            >
              <ArrowLeft aria-hidden className="size-5" />
              {t.leave}
            </FocusableButton>
            <h1 className="font-display text-title font-semibold">{t.title}</h1>
            <div
              role="tablist"
              aria-label={t.games}
              className="flex gap-1 rounded-full bg-black/50 p-1 ring-1 ring-white/10 backdrop-blur tv:ml-auto desktop:ml-auto"
            >
              {ACTIVITIES.map((key) => (
                <FocusableButton
                  key={key}
                  focusKey={`sandbox:${key}`}
                  remember={false}
                  role="tab"
                  aria-selected={activity === key}
                  onClick={() => setActivity(key)}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-body font-semibold transition-colors",
                    activity === key
                      ? "bg-brand-teal text-black"
                      : "text-text-secondary hover:bg-white/10 hover:text-text-primary",
                    focusGlow,
                  )}
                >
                  {ACTIVITY_ICON[key]}
                  <span className="max-[30rem]:sr-only">{t.activities[key].label}</span>
                </FocusableButton>
              ))}
            </div>
          </header>

          <div className="relative min-h-0 flex-1">
            {!on && <CameraPrompt loading={status === "loading"} reduce={reduce} />}
            {on && hold > 0 && (
              <div
                role="status"
                className="absolute top-4 left-1/2 grid size-24 place-items-center"
                style={{ transform: "translateX(-50%)" }}
              >
                <HoldRing progress={hold} className="absolute inset-0" />
                <span className="text-caption font-semibold">{t.leave}</span>
              </div>
            )}
            {on && activity === "bubbles" && (
              <p
                role="status"
                className="absolute top-2 right-[max(1rem,var(--safe-x))] rounded-2xl bg-black/55 px-4 py-2 text-right backdrop-blur"
              >
                <span className="block font-display text-headline leading-none font-semibold tabular-nums">
                  {score.score}
                </span>
                <span className="text-caption text-text-secondary tabular-nums">
                  {score.combo > 1 ? `${t.combo} ×${Math.min(score.combo, 5)} · ` : ""}
                  {t.best} {score.best}
                </span>
              </p>
            )}
            {on && handsSeen === 0 && (
              <p className="absolute inset-x-0 top-1/3 text-center text-lead text-text-secondary">
                {gestureCopy[locale].showHand}
              </p>
            )}
          </div>

          <footer className="flex flex-wrap items-center gap-3 bg-linear-to-t from-black/85 to-transparent px-[max(1rem,var(--safe-x))] pt-8 pb-[max(1rem,env(safe-area-inset-bottom),var(--safe-y))]">
            <p className="min-w-0 flex-1 text-body text-text-secondary">
              {t.activities[activity].hint}{" "}
              <span className="text-text-primary/70">{t.holdToLeave}</span>
            </p>
            {activity === "paint" && (
              <div role="group" aria-label={t.color} className="flex items-center gap-1.5">
                {(["rainbow", ...PAINT_COLORS] as PaintColor[]).map((value) => (
                  <FocusableButton
                    key={value}
                    remember={false}
                    aria-label={value === "rainbow" ? t.rainbow : colorName(value, locale)}
                    aria-pressed={color === value}
                    onClick={() => setColor(value)}
                    className={cn(
                      "size-9 rounded-full ring-2 transition-transform",
                      color === value
                        ? "[transform:scale(1.1)] ring-white"
                        : "ring-white/20 hover:ring-white/50",
                      focusGlow,
                    )}
                    style={{
                      background:
                        value === "rainbow"
                          ? "conic-gradient(#00ddb3, #22d3ee, #7b5cff, #e040fb, #ffb547, #00ddb3)"
                          : value,
                    }}
                  />
                ))}
                <FocusableButton
                  remember={false}
                  onClick={() => board.current.clear()}
                  className={cn(
                    "ml-1 inline-flex min-h-10 items-center gap-2 rounded-full bg-black/50 px-3.5 text-body font-semibold ring-1 ring-white/15 hover:bg-white/10",
                    focusGlow,
                  )}
                >
                  <Eraser aria-hidden className="size-4" />
                  {t.clear}
                </FocusableButton>
              </div>
            )}
            {(activity === "sound" || activity === "bubbles") && (
              <FocusableButton
                remember={false}
                aria-pressed={sound}
                onClick={() => setSound((value) => !value)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-body font-semibold ring-1 transition-colors",
                  sound
                    ? "bg-brand-teal text-black ring-brand-teal"
                    : "bg-black/50 ring-white/15 hover:bg-white/10",
                  focusGlow,
                )}
              >
                {sound ? (
                  <Volume2 aria-hidden className="size-4" />
                ) : (
                  <VolumeX aria-hidden className="size-4" />
                )}
                {sound ? t.soundOn : t.soundOff}
              </FocusableButton>
            )}
            <div
              role="group"
              aria-label={t.viewLabel}
              className="flex gap-1 rounded-full bg-black/50 p-1 ring-1 ring-white/10"
            >
              {(
                [
                  ["camera", t.camera, <Camera key="c" aria-hidden className="size-4" />],
                  ["hand", t.hand, <Hand key="h" aria-hidden className="size-4" />],
                ] as const
              ).map(([value, label, icon]) => (
                <FocusableButton
                  key={value}
                  remember={false}
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-caption font-semibold transition-colors",
                    view === value
                      ? "bg-white/15 text-text-primary"
                      : "text-text-secondary hover:text-text-primary",
                    focusGlow,
                  )}
                >
                  {icon}
                  {label}
                </FocusableButton>
              ))}
            </div>
          </footer>
        </div>
      </FocusContext.Provider>
    </div>
  );
}

/** Sin cámara: invita a prenderla (con la mano dibujada saludando). */
function CameraPrompt({ loading, reduce }: { loading: boolean; reduce: boolean }) {
  const t = copy[useLocale()];
  return (
    <div className="absolute inset-0 grid place-items-center px-6">
      <div className="flex max-w-md flex-col items-center gap-5 text-center">
        <div
          aria-hidden
          className="relative h-44 w-44 overflow-hidden rounded-full bg-brand-teal/8 ring-1 ring-brand-teal/30"
          style={{ "--hand": "7.5rem", "--arrow": "1.5rem" } as CSSProperties}
        >
          <GestureDemo kind="hand" reduce={reduce} />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-headline font-semibold">{t.promptTitle}</h2>
          <p className="text-lead text-text-secondary">{t.promptText}</p>
        </div>
        <FocusableButton
          focusKey="sandbox:camera"
          remember={false}
          disabled={loading}
          onClick={() => requestCamera()}
          className={cn(
            "inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-teal px-7 text-body font-semibold text-black shadow-[0_0_28px_rgb(0_221_179/0.45)] disabled:opacity-60",
            focusGlow,
          )}
        >
          {loading ? (
            <Loader2 aria-hidden className="size-5 animate-spin" />
          ) : (
            <Camera aria-hidden className="size-5" />
          )}
          {loading ? t.turningOn : t.turnOn}
        </FocusableButton>
      </div>
    </div>
  );
}
