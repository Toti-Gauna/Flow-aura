"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { MotionStage } from "@/components/games/motion/motion-stage";
import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { RITMO_TRACKS, trackById, type TrackId } from "@/lib/games/ritmo/tracks";
import { defineCopy } from "@/lib/i18n/copy";

import { RitmoScene, type RitmoOptions } from "./ritmo-scene";
import { CANVAS_CLASS, useScene } from "../sable/kit/canvas";
import { StageOptions } from "../sable/kit/stage-options";

const copy = defineCopy({
  es: {
    title: "Ritmo",
    tagline: "Las notas vienen por cuatro haces de luz. Golpealas justo cuando llegan al parche.",
    howCamera:
      "Hay dos parches de cada lado: llevá la mano al parche cuando la nota llega. La música se hace en el momento.",
    howFallback:
      "Sin cámara: las teclas D, F, J y K son los cuatro parches (de izquierda a derecha), o tocá los parches con el mouse o el dedo.",
    track: "Tema",
    bpm: (name: string, bpm: number) => `${name} · ${bpm}`,
    perfect: "¡Perfecto!",
    good: "Bien",
    miss: "Uy",
    combo: (count: number, multiplier: number) =>
      multiplier > 1 ? `Combo ${count} · ×${multiplier}` : `Combo ${count}`,
    accuracy: "Precisión",
    grade: "Nota",
    bestCombo: "Mejor combo",
    perfects: "Perfectos",
  },
  en: {
    title: "Rhythm",
    tagline: "Notes travel down four beams of light. Hit them right as they reach the pad.",
    howCamera:
      "There are two pads on each side: move your hand onto the pad when the note arrives. The music is made on the spot.",
    howFallback:
      "No camera: the D, F, J and K keys are the four pads (left to right), or touch the pads with the mouse or your finger.",
    track: "Track",
    bpm: (name: string, bpm: number) => `${name} · ${bpm}`,
    perfect: "Perfect!",
    good: "Good",
    miss: "Oops",
    combo: (count: number, multiplier: number) =>
      multiplier > 1 ? `Combo ${count} · ×${multiplier}` : `Combo ${count}`,
    accuracy: "Accuracy",
    grade: "Grade",
    bestCombo: "Best combo",
    perfects: "Perfects",
  },
});

const TRACK_KEY = "flow-aura:games:ritmo:track";

function RitmoCanvas({ options }: { options: RitmoOptions }) {
  const { canvasRef } = useScene(() => new RitmoScene(), options);
  return <canvas ref={canvasRef} aria-hidden data-game-canvas="ritmo" className={CANVAS_CLASS} />;
}

export default function RitmoGame() {
  const t = useCopy(copy);
  const locale = useLocale();
  const [track, setTrack] = useState<TrackId>("brisa");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TRACK_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferencia del dispositivo, después de hidratar
      if (saved) setTrack(trackById(saved).id);
    } catch {
      // Sin almacenamiento, queda el primer tema.
    }
  }, []);

  const choose = useCallback((next: TrackId) => {
    setTrack(next);
    try {
      window.localStorage.setItem(TRACK_KEY, next);
    } catch {
      // Dura la sesión.
    }
  }, []);

  const options = useMemo<RitmoOptions>(
    () => ({
      track,
      labels: {
        perfect: t.perfect,
        good: t.good,
        miss: t.miss,
        combo: t.combo,
        accuracy: t.accuracy,
        grade: t.grade,
        bestCombo: t.bestCombo,
        perfects: t.perfects,
      },
    }),
    [track, t],
  );
  const tracks = useMemo(
    () => RITMO_TRACKS.map((item) => ({ id: item.id, label: t.bpm(item.name[locale], item.bpm) })),
    [t, locale],
  );

  return (
    <MotionStage
      slug={`ritmo-${track}`}
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={2}
      pauseGesture="none"
      accent="#d946ef"
    >
      <RitmoCanvas options={options} />
      <StageOptions label={t.track} options={tracks} value={track} onChange={choose} />
    </MotionStage>
  );
}
