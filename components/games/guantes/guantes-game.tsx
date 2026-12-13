"use client";

import { useMemo } from "react";

import { MotionStage } from "@/components/games/motion/motion-stage";
import { useCopy } from "@/components/i18n/locale-provider";
import { defineCopy } from "@/lib/i18n/copy";

import { GuantesScene, type GuantesOptions } from "./guantes-scene";
import { CANVAS_CLASS, useScene } from "../sable/kit/canvas";

const copy = defineCopy({
  es: {
    title: "Guantes",
    tagline:
      "Tres rounds de 45 segundos: pegale a los blancos que se encienden y esquivá lo que viene.",
    howCamera:
      "Tirá el golpe sobre el blanco: rojo con la izquierda (I), violeta con la derecha (D). Cuando avisa un golpe, inclinate para el otro lado o agachate.",
    howFallback:
      "Sin cámara: llevá el mouse o el dedo rápido al blanco (o hacé clic encima). Flechas a los costados para esquivar y abajo para agacharte.",
    left: "I",
    right: "D",
    dodgeLeft: "¡Esquivá a la derecha! →",
    dodgeRight: "← ¡Esquivá a la izquierda!",
    dodgeHigh: "¡Agachate! ↓",
    dodged: "¡Esquivado!",
    taken: "¡Te la dieron!",
    rest: "Descanso",
    round: (round: number, total: number) => `Viene el round ${round} de ${total}`,
    note: (round: number, total: number, combo: number) =>
      combo >= 3 ? `Round ${round}/${total} · Combo ${combo}` : `Round ${round}/${total}`,
    energy: "Energía",
    punches: "Golpes",
    accuracy: "Precisión",
    dodges: "Esquives",
    energyStat: "Energía",
  },
  en: {
    title: "Gloves",
    tagline: "Three 45-second rounds: punch the targets that light up and dodge what's coming.",
    howCamera:
      "Throw the punch at the target: red with your left (L), violet with your right (R). When a hit is announced, lean the other way or duck.",
    howFallback:
      "No camera: move the mouse or your finger fast onto the target (or click on it). Side arrows to dodge, down arrow to duck.",
    left: "L",
    right: "R",
    dodgeLeft: "Dodge right! →",
    dodgeRight: "← Dodge left!",
    dodgeHigh: "Duck! ↓",
    dodged: "Dodged!",
    taken: "That one landed!",
    rest: "Rest",
    round: (round: number, total: number) => `Round ${round} of ${total} coming up`,
    note: (round: number, total: number, combo: number) =>
      combo >= 3 ? `Round ${round}/${total} · Combo ${combo}` : `Round ${round}/${total}`,
    energy: "Energy",
    punches: "Punches",
    accuracy: "Accuracy",
    dodges: "Dodges",
    energyStat: "Energy",
  },
});

function GuantesCanvas({ options }: { options: GuantesOptions }) {
  const { canvasRef } = useScene(() => new GuantesScene(), options);
  return <canvas ref={canvasRef} aria-hidden data-game-canvas="guantes" className={CANVAS_CLASS} />;
}

export default function GuantesGame() {
  const t = useCopy(copy);
  const options = useMemo<GuantesOptions>(
    () => ({
      labels: {
        left: t.left,
        right: t.right,
        dodge: [t.dodgeLeft, t.dodgeRight, t.dodgeHigh],
        dodged: t.dodged,
        taken: t.taken,
        rest: t.rest,
        round: t.round,
        note: t.note,
        energy: t.energy,
        punches: t.punches,
        accuracy: t.accuracy,
        dodges: t.dodges,
        energyStat: t.energyStat,
      },
    }),
    [t],
  );
  return (
    <MotionStage
      slug="guantes"
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={2}
      face
      pauseGesture="none"
      accent="#ef4444"
    >
      <GuantesCanvas options={options} />
    </MotionStage>
  );
}
