"use client";

import { useMemo } from "react";

import { MotionStage } from "@/components/games/motion/motion-stage";
import { useCopy } from "@/components/i18n/locale-provider";
import { defineCopy } from "@/lib/i18n/copy";

import { EsquiveScene, type EsquiveOptions } from "./esquive-scene";
import { CANVAS_CLASS, useScene } from "../sable/kit/canvas";

const copy = defineCopy({
  es: {
    title: "Esquive",
    tagline: "Un túnel de neón y paredes de luz que se te vienen encima. Pasá por los huecos.",
    howCamera:
      "Inclinate o correte a los costados para alinearte con el hueco y agachate bajo las vigas rosas. Dejá una mano a la vista: si el sensor no ve ninguna, pausa.",
    howFallback:
      "Sin cámara: flechas izquierda y derecha (o arrastrar con el mouse o el dedo) para moverte; flecha abajo para agacharte.",
    duck: "¡Agachate!",
    streak: (multiplier: number) => `Racha ×${multiplier}`,
    passed: "Paredes",
    shards: "Esquirlas",
    bestStreak: "Mejor racha",
    time: "Tiempo",
  },
  en: {
    title: "Dodge",
    tagline: "A neon tunnel and walls of light rushing at you. Slip through the gaps.",
    howCamera:
      "Lean or step sideways to line up with the gap, and duck under the pink beams. Keep one hand in view: if the sensor sees none, it pauses.",
    howFallback:
      "No camera: left and right arrows (or drag with the mouse or your finger) to move; down arrow to duck.",
    duck: "Duck!",
    streak: (multiplier: number) => `Streak ×${multiplier}`,
    passed: "Walls",
    shards: "Shards",
    bestStreak: "Best streak",
    time: "Time",
  },
});

function EsquiveCanvas({ options }: { options: EsquiveOptions }) {
  const { canvasRef } = useScene(() => new EsquiveScene(), options);
  return <canvas ref={canvasRef} aria-hidden data-game-canvas="esquive" className={CANVAS_CLASS} />;
}

export default function EsquiveGame() {
  const t = useCopy(copy);
  const options = useMemo<EsquiveOptions>(
    () => ({
      labels: {
        duck: t.duck,
        streak: t.streak,
        passed: t.passed,
        shards: t.shards,
        bestStreak: t.bestStreak,
        time: t.time,
      },
    }),
    [t],
  );
  return (
    <MotionStage
      slug="esquive"
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={1}
      face
      pauseGesture="none"
      accent="#38bdf8"
    >
      <EsquiveCanvas options={options} />
    </MotionStage>
  );
}
