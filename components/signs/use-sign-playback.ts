"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { itemAt, type SignPlan } from "@/lib/signs/planner";
import { samplePose } from "@/lib/signs/timeline";
import type { BodyPose } from "@/lib/signs/types";

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;

export interface SignCursor {
  /** Índice de la seña en curso (−1: ninguna). */
  readonly item: number;
  /** Índice de la letra en curso dentro de un deletreo (−1: no deletrea). */
  readonly letter: number;
}

const NO_CURSOR: SignCursor = { item: -1, letter: -1 };

/** Dónde va el plan en `time`: qué seña y, si deletrea, qué letra. */
export function cursorAt(plan: SignPlan, time: number): SignCursor {
  const item = itemAt(plan, time);
  if (item < 0) return NO_CURSOR;
  const letters = plan.items[item]!.letters;
  let letter = -1;
  for (let index = 0; index < letters.length; index += 1) {
    if (time >= letters[index]!.start) letter = index;
  }
  return { item, letter };
}

export interface SignPlayback {
  /** Para `<SignAvatar sample>`. */
  sample: () => BodyPose;
  cursor: SignCursor;
  playing: boolean;
  /** Terminó y quedó en reposo. */
  ended: boolean;
  play: () => void;
  pause: () => void;
  restart: () => void;
}

/**
 * Reloj propio para reproducir un plan fuera del player: play/pausa, velocidad y repetición.
 * El tiempo vive en un ref (lo lee el dibujo en cada cuadro); el estado solo cambia cuando
 * cambia la palabra o la letra, para el rótulo.
 */
export function useSignPlayback(
  plan: SignPlan,
  options: { speed: number; loop: boolean },
): SignPlayback {
  const time = useRef(0);
  const live = useRef({ plan, ...options });
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [cursor, setCursor] = useState<SignCursor>(NO_CURSOR);

  useEffect(() => {
    live.current = { plan, ...options };
  });

  // Un plan nuevo arranca desde el principio y se reproduce solo.
  const [seen, setSeen] = useState(plan);
  if (seen !== plan) {
    setSeen(plan);
    setPlaying(plan.items.length > 0);
    setEnded(false);
    setCursor(NO_CURSOR);
  }
  useEffect(() => {
    time.current = 0;
  }, [plan]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const { plan: current, speed, loop } = live.current;
      // Una pestaña en segundo plano no adelanta el plan de golpe al volver.
      const dt = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      time.current += dt * speed;
      if (time.current >= current.total) {
        if (loop && current.items.length > 0) {
          time.current = 0;
        } else {
          time.current = current.total;
          setPlaying(false);
          setEnded(true);
        }
      }
      const next = cursorAt(current, time.current);
      setCursor((value) =>
        value.item === next.item && value.letter === next.letter ? value : next,
      );
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const sample = useCallback(() => samplePose(live.current.plan.keys, time.current), []);
  const play = useCallback(() => {
    if (time.current >= live.current.plan.total) time.current = 0;
    setEnded(false);
    setPlaying(live.current.plan.items.length > 0);
  }, []);
  const pause = useCallback(() => setPlaying(false), []);
  const restart = useCallback(() => {
    time.current = 0;
    setEnded(false);
    setCursor(NO_CURSOR);
    setPlaying(live.current.plan.items.length > 0);
  }, []);

  return { sample, cursor, playing, ended, play, pause, restart };
}
