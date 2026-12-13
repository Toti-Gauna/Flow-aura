"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { itemAt, planText, type SignPlan } from "@/lib/signs/planner";
import { REST_POSE } from "@/lib/signs/pose";
import type { SignSourceStatus, SignTextSource } from "@/lib/signs/sources";
import { SignStream } from "@/lib/signs/stream";
import { samplePose } from "@/lib/signs/timeline";
import type { BodyPose } from "@/lib/signs/types";

import { captionFor, sameCaption, type SignCaptionData } from "./sign-caption";

const IDLE: SignSourceStatus = { state: "idle" };
const seconds = () => performance.now() / 1000;

export interface LiveSigns {
  sample: () => BodyPose;
  caption: SignCaptionData | null;
  status: SignSourceStatus;
  /** Lo último que entregó la fuente (para mostrar qué se oyó). */
  heard: string;
}

/**
 * Señas desde una fuente sin tiempo (micrófono o modelo): el texto entra a una cola
 * (`SignStream`) que seña apenas llega, sin reiniciar con cada resultado parcial y sin
 * acumular atraso. `source` tiene que ser estable (memorizada) o `null` para no escuchar.
 */
export function useLiveSigns(source: SignTextSource | null): LiveSigns {
  const stream = useRef<SignStream | null>(null);
  const [status, setStatus] = useState<{ source: SignTextSource | null; value: SignSourceStatus }>({
    source: null,
    value: IDLE,
  });
  const [heard, setHeard] = useState("");
  const [caption, setCaption] = useState<SignCaptionData | null>(null);

  useEffect(() => {
    if (!source) return;
    const queue = new SignStream();
    stream.current = queue;
    source.start({
      onSegment: (segment) => {
        if (!segment) return;
        queue.push(segment.text, segment.final);
        setHeard(segment.text);
      },
      onStatus: (value) => setStatus({ source, value }),
    });
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = seconds();
      queue.update(now);
      const current = queue.current(now);
      const next = current ? captionFor(current.item, current.time) : null;
      setCaption((value) => (sameCaption(value, next) ? value : next));
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      source.stop();
      stream.current = null;
      setCaption(null);
      setHeard("");
    };
  }, [source]);

  const sample = useCallback(() => stream.current?.sample(seconds()) ?? REST_POSE, []);
  return {
    sample,
    caption: source ? caption : null,
    status: source && status.source === source ? status.value : IDLE,
    heard: source ? heard : "",
  };
}

export interface CueSigns {
  sample: () => BodyPose;
  caption: SignCaptionData | null;
  /** Hay un subtítulo en pantalla en este momento. */
  active: boolean;
}

interface TimedCue {
  text: string;
  start: number;
  end: number;
  plan: SignPlan;
}

/**
 * Señas desde una fuente con tiempo (subtítulos): cada cue se planifica para que entre en su
 * duración y la pose sale del tiempo del video, así que pausar, saltar o cambiar la
 * velocidad no necesita nada más: las señas van donde va el video.
 */
export function useCueSigns(
  source: SignTextSource | null,
  video: HTMLVideoElement | null,
): CueSigns {
  const cue = useRef<TimedCue | null>(null);
  const [active, setActive] = useState(false);
  const [caption, setCaption] = useState<SignCaptionData | null>(null);

  useEffect(() => {
    if (!source || !video) return;
    source.start({
      onSegment: (segment) => {
        if (!segment || segment.start === undefined || segment.end === undefined) {
          setActive(false);
          return;
        }
        // La vuelta al descanso puede pisar el cue que sigue: se planifica para el cue solo.
        const duration = Math.max(0.4, segment.end - segment.start);
        cue.current = {
          text: segment.text,
          start: segment.start,
          end: segment.end,
          plan: planText(segment.text, { duration }),
        };
        setActive(true);
      },
      onStatus: () => undefined,
    });
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const current = cue.current;
      let next: SignCaptionData | null = null;
      if (current) {
        const time = video.currentTime - current.start;
        const index = time >= 0 ? itemAt(current.plan, time) : -1;
        if (index >= 0) next = captionFor(current.plan.items[index]!, time);
      }
      setCaption((value) => (sameCaption(value, next) ? value : next));
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      source.stop();
      cue.current = null;
      setActive(false);
      setCaption(null);
    };
  }, [source, video]);

  const sample = useCallback(() => {
    const current = cue.current;
    if (!current || !video) return REST_POSE;
    const time = video.currentTime - current.start;
    // Fuera del cue (un salto hacia atrás, o ya terminó): descanso.
    if (time < -0.05 || time > current.plan.total + 0.5) return REST_POSE;
    return samplePose(current.plan.keys, time);
  }, [video]);

  return { sample, caption: source ? caption : null, active: source ? active : false };
}
