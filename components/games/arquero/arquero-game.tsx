"use client";

import { useMemo } from "react";

import { MotionStage } from "@/components/games/motion/motion-stage";
import { useCopy } from "@/components/i18n/locale-provider";
import { defineCopy } from "@/lib/i18n/copy";

import { ArqueroScene, type ArqueroOptions } from "./arquero-scene";
import { CANVAS_CLASS, useScene } from "../sable/kit/canvas";

const copy = defineCopy({
  es: {
    title: "Arquero",
    tagline: "Te patean desde el fondo de la cancha. Poné los guantes y que no pase ninguna.",
    howCamera:
      "Tus manos son los guantes: llevalas adonde viene la pelota (el aro dorado marca dónde llega). Acercarlas las agranda.",
    howFallback:
      "Sin cámara: el mouse o el dedo mueven un guante. Con teclado, las flechas lo mueven.",
    save: "¡Atajadón!",
    goal: "¡Gol!",
    streak: (multiplier: number) => `Racha ×${multiplier}`,
    saves: "Atajadas",
    bestStreak: "Mejor racha",
    percent: "Efectividad",
    shots: "Tiros",
  },
  en: {
    title: "Goalkeeper",
    tagline: "They shoot from deep in the pitch. Get your gloves up and let nothing through.",
    howCamera:
      "Your hands are the gloves: move them to where the ball is going (the gold ring marks the spot). Bring them closer to make them bigger.",
    howFallback:
      "No camera: the mouse or your finger moves one glove. On a keyboard, use the arrows.",
    save: "What a save!",
    goal: "Goal!",
    streak: (multiplier: number) => `Streak ×${multiplier}`,
    saves: "Saves",
    bestStreak: "Best streak",
    percent: "Save rate",
    shots: "Shots",
  },
});

function ArqueroCanvas({ options }: { options: ArqueroOptions }) {
  const { canvasRef } = useScene(() => new ArqueroScene(), options);
  return <canvas ref={canvasRef} aria-hidden data-game-canvas="arquero" className={CANVAS_CLASS} />;
}

export default function ArqueroGame() {
  const t = useCopy(copy);
  const options = useMemo<ArqueroOptions>(
    () => ({
      labels: {
        save: t.save,
        goal: t.goal,
        streak: t.streak,
        saves: t.saves,
        bestStreak: t.bestStreak,
        percent: t.percent,
        shots: t.shots,
      },
    }),
    [t],
  );
  return (
    <MotionStage
      slug="arquero"
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={2}
      pauseGesture="none"
      accent="#facc15"
    >
      <ArqueroCanvas options={options} />
    </MotionStage>
  );
}
