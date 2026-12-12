"use client";

import { RotateCcw, Sparkles, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { focusGlow } from "@/components/ui/focus";
import {
  CATCH_MAX_COMBO,
  CatchGame,
  loadCatchBest,
  loadPersonalModel,
  palmCenter,
  PointerSession,
  PoseEstimator,
  saveCatchBest,
  type CatchOrb,
  type HandLandmarks,
} from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { captureHands, onHandFrame } from "./hand-bus";
import type { HandFrame } from "./hand-camera";

const copy = defineCopy({
  es: {
    title: "Atrapá el aura",
    how: "Llevá el puntero hasta un aura y hacé la pinza para atraparla. Las doradas valen el triple.",
    ready: "Mostrá la mano para empezar",
    score: "Puntos",
    time: "Tiempo",
    combo: (value: number): string => `Combo ×${value}`,
    over: "¡Tiempo!",
    result: (caught: number): string =>
      caught === 1 ? "Atrapaste 1 aura." : `Atrapaste ${caught} auras.`,
    best: (value: number): string => `Tu mejor puntaje: ${value}`,
    record: "¡Nuevo récord!",
    again: "Jugar de nuevo",
    exit: "Empezar a usar los gestos",
    orb: "Aura",
    golden: "Aura dorada",
  },
  en: {
    title: "Catch the aura",
    how: "Move the pointer onto an aura and pinch to catch it. Golden ones are worth triple.",
    ready: "Show your hand to start",
    score: "Score",
    time: "Time",
    combo: (value) => `Combo ×${value}`,
    over: "Time's up!",
    result: (caught) => (caught === 1 ? "You caught 1 aura." : `You caught ${caught} auras.`),
    best: (value) => `Your best score: ${value}`,
    record: "New record!",
    again: "Play again",
    exit: "Start using gestures",
    orb: "Aura",
    golden: "Golden aura",
  },
});

interface Hud {
  orbs: readonly CatchOrb[];
  score: number;
  combo: number;
  seconds: number;
  started: boolean;
}

interface Result {
  score: number;
  caught: number;
  best: number;
  record: boolean;
}

const IDLE_HUD: Hud = { orbs: [], score: 0, combo: 0, seconds: 30, started: false };

/** La mano más grande en la imagen: la que está más cerca de la cámara. */
function primary(hands: readonly HandLandmarks[]): HandLandmarks | undefined {
  return hands[0];
}

export interface CatchGameViewProps {
  reduce: boolean;
  /** Se atrapó un aura (la llama festeja). */
  onCatch?: () => void;
  onExit: () => void;
  /** La escena de fondo (la llama en 3D), si hay. */
  backdrop?: ReactNode;
}

/**
 * El minijuego del final del tutorial: práctica del puntero y la pinza. La mano mueve un
 * cursor por el escenario; la pinza atrapa el aura que tiene debajo. También se puede jugar
 * tocando o con el mouse. Mientras dura, toma las manos: los gestos no navegan la app.
 */
export function CatchGameView({ reduce, onCatch, onExit, backdrop }: CatchGameViewProps) {
  const t = copy[useLocale()];
  const stage = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0);
  const [hud, setHud] = useState<Hud>(IDLE_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; points: number }[]>([]);
  const tapped = useRef<{ x: number; y: number } | null>(null);
  const onCatchRef = useRef(onCatch);
  useEffect(() => {
    onCatchRef.current = onCatch;
  });

  useEffect(() => {
    const release = captureHands();
    const box = stage.current?.getBoundingClientRect();
    const game = new CatchGame({ aspect: box && box.height > 0 ? box.width / box.height : 16 / 9 });
    const pointer = new PointerSession();
    const estimator = new PoseEstimator();
    estimator.setModel(loadPersonalModel());
    let latest: HandFrame | null = null;
    let handled: HandFrame | null = null;
    let started = false;
    let shown = "";
    let raf = 0;
    const off = onHandFrame((frame) => {
      latest = frame;
    });

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      let click = tapped.current;
      tapped.current = null;
      if (latest && latest !== handled) {
        handled = latest;
        const { hands, world, gestures, t: at, aspect } = latest;
        const hand = primary(hands);
        const pose = hand ? estimator.update(hand, world[0], gestures[0]) : "none";
        if (!hand) estimator.reset();
        const frame = pointer.update(hand, pose, at, aspect);
        const element = cursor.current;
        if (element) {
          element.style.opacity = frame.position ? "1" : "0";
          if (frame.position) {
            element.style.left = `${frame.position.x * 100}%`;
            element.style.top = `${frame.position.y * 100}%`;
          }
          element.dataset.pressed = String(frame.pressed);
        }
        click ??= frame.click;
        // El reloj arranca cuando aparece la mano (o con el primer toque).
        if (hand && palmCenter(hand)) started = true;
      }
      if (click) started = true;
      if (!started) return;
      for (const event of game.update(click, now)) {
        if (event.type === "caught") {
          onCatchRef.current?.();
          const pop = { id: event.orb.id, x: event.orb.x, y: event.orb.y, points: event.points };
          setPops((current) => [...current.slice(-4), pop]);
        } else if (event.type === "over") {
          const before = loadCatchBest();
          const best = saveCatchBest(event.score);
          setResult({
            score: event.score,
            caught: game.state.caught,
            best,
            record: event.score > before && event.score > 0,
          });
        }
      }
      const state = game.state;
      const seconds = Math.ceil(state.remaining / 1000);
      const key = `${state.orbs.map((orb) => orb.id).join(",")}:${state.score}:${state.combo}:${seconds}`;
      if (key !== shown) {
        shown = key;
        setHud({
          orbs: state.orbs,
          score: state.score,
          combo: state.combo,
          seconds,
          started: true,
        });
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      off();
      release();
    };
  }, [round]);

  const restart = () => {
    setResult(null);
    setPops([]);
    setHud(IDLE_HUD);
    setRound((value) => value + 1);
  };

  return (
    <div
      ref={stage}
      data-catch-game={result ? "over" : hud.started ? "playing" : "ready"}
      className="relative min-h-0 flex-1 touch-none overflow-hidden select-none"
      onPointerDown={(event) => {
        if (result) return;
        const box = event.currentTarget.getBoundingClientRect();
        tapped.current = {
          x: (event.clientX - box.left) / box.width,
          y: (event.clientY - box.top) / box.height,
        };
      }}
    >
      {backdrop}

      <div className="pointer-events-none absolute inset-x-0 top-3 flex items-start justify-center gap-3 px-4">
        <div className="glass flex items-center gap-5 rounded-full px-5 py-2 text-body tabular-nums">
          <span className="flex items-baseline gap-2">
            <span className="text-caption text-text-secondary">{t.score}</span>
            <strong data-catch-score className="font-display text-lead font-semibold">
              {hud.score}
            </strong>
          </span>
          <span className="flex items-baseline gap-2">
            <span className="text-caption text-text-secondary">{t.time}</span>
            <strong
              className={cn(
                "font-display text-lead font-semibold",
                hud.seconds <= 5 && hud.started && "text-amber-300",
              )}
            >
              {hud.seconds}
            </strong>
          </span>
          {hud.combo > 1 && (
            <span className="rounded-full bg-brand-teal/15 px-2.5 py-0.5 text-caption font-semibold text-brand-teal">
              {t.combo(Math.min(hud.combo, CATCH_MAX_COMBO))}
            </span>
          )}
        </div>
      </div>

      {!hud.started && !result && (
        <p
          role="status"
          className="glass pointer-events-none absolute top-1/2 left-1/2 max-w-[min(90%,32rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl px-6 py-4 text-center text-lead text-balance"
        >
          <strong className="mb-1 block font-display text-title font-semibold">{t.title}</strong>
          {t.how}
          <span className="mt-2 block text-body text-brand-teal">{t.ready}</span>
        </p>
      )}

      {!result &&
        hud.orbs.map((orb) => (
          <span
            key={orb.id}
            role="img"
            aria-label={orb.golden ? t.golden : t.orb}
            data-catch-orb={orb.golden ? "golden" : "aura"}
            className={cn(
              "absolute grid size-[clamp(3.5rem,11vmin,7rem)] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full",
              "motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]",
              orb.golden
                ? "bg-[radial-gradient(circle_at_35%_30%,#fff7d6,#fbbf24_45%,#b4530966_72%,transparent_74%)] shadow-[0_0_48px_rgb(251_191_36/0.7)]"
                : "bg-[radial-gradient(circle_at_35%_30%,#eafffb,#00ddb3_45%,#7b5cff66_72%,transparent_74%)] shadow-[0_0_48px_rgb(0_221_179/0.6)]",
            )}
            style={{ left: `${orb.x * 100}%`, top: `${orb.y * 100}%` }}
          >
            <Sparkles aria-hidden className="size-1/3 text-white/90" />
          </span>
        ))}

      <AnimatePresence>
        {pops.map((pop) => (
          <motion.span
            key={pop.id}
            aria-hidden
            initial={{ opacity: 1, y: 0, scale: reduce ? 1 : 0.7 }}
            animate={{ opacity: 0, y: reduce ? 0 : -56, scale: 1.15 }}
            transition={{ duration: 0.7 }}
            onAnimationComplete={() =>
              setPops((current) => current.filter((item) => item.id !== pop.id))
            }
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-display text-title font-semibold text-brand-teal drop-shadow-[0_0_12px_rgb(0_221_179/0.8)]"
            style={{ left: `${pop.x * 100}%`, top: `${pop.y * 100}%` }}
          >
            +{pop.points}
          </motion.span>
        ))}
      </AnimatePresence>

      {/* El puntero del juego: lo mueve el bucle, sin pasar por React. */}
      <div
        ref={cursor}
        aria-hidden
        className="group pointer-events-none absolute z-10 opacity-0 transition-opacity duration-150"
        style={{ left: "50%", top: "50%" }}
      >
        <span className="absolute block size-10 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_18px_rgb(0_221_179/0.9)] ring-2 ring-white transition-transform duration-100 group-data-[pressed=true]:scale-60 group-data-[pressed=true]:bg-brand-teal/60" />
        <span className="absolute block size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
      </div>

      {result && (
        <motion.div
          role="status"
          initial={reduce ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute inset-0 grid place-items-center bg-[#030809]/60 px-4 backdrop-blur-sm"
        >
          <div className="glass flex w-full max-w-md flex-col items-center gap-3 rounded-3xl px-6 py-7 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-brand-teal/15 text-brand-teal">
              <Trophy aria-hidden className="size-7" />
            </span>
            <p className="font-display text-title font-semibold">{t.over}</p>
            <p className="font-display text-display leading-none font-semibold tabular-nums">
              {result.score}
            </p>
            <p className="text-body text-text-secondary">
              {t.result(result.caught)} {result.record ? t.record : t.best(result.best)}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <FocusableButton
                focusKey="catch-game:again"
                remember={false}
                onClick={restart}
                className={cn(
                  "inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-body font-semibold text-text-primary ring-1 ring-white/20 hover:bg-white/10",
                  focusGlow,
                )}
              >
                <RotateCcw aria-hidden className="size-5" />
                {t.again}
              </FocusableButton>
              <FocusableButton
                focusKey="catch-game:exit"
                remember={false}
                onClick={onExit}
                className={cn(
                  "inline-flex min-h-12 items-center rounded-full bg-brand-teal px-6 text-body font-semibold text-black shadow-[0_0_28px_rgb(0_221_179/0.45)]",
                  focusGlow,
                )}
              >
                {t.exit}
              </FocusableButton>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
