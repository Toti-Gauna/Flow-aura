"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { MotionStage } from "@/components/games/motion/motion-stage";
import { useCopy } from "@/components/i18n/locale-provider";
import type { SableMode } from "@/lib/games/sable/sable";
import { defineCopy } from "@/lib/i18n/copy";

import { CANVAS_CLASS, useScene } from "./kit/canvas";
import { StageOptions } from "./kit/stage-options";
import { SableScene, type SableOptions } from "./sable-scene";

const copy = defineCopy({
  es: {
    title: "Sable",
    tagline: "Las auras saltan y vos las cortás en el aire. Las bombas de estática, ni tocarlas.",
    howCamera:
      "Pasá la mano rápido por encima de las auras: el tajo corta. Varias en un mismo tajo dan combo.",
    howFallback:
      "Sin cámara: mové el mouse o el dedo rápido sobre las auras. Con teclado, las flechas mueven la mano.",
    mode: "Modo",
    classic: "Clásico",
    arcade: "Arcade 60 s",
    combo: (count: number, bonus: number) => `Combo ×${count}  +${bonus}`,
    comboNote: (count: number) => `Tajo ×${count}`,
    sliced: "Auras cortadas",
    bestCombo: "Mejor tajo",
    accuracy: "Precisión",
    bombs: "Bombas",
  },
  en: {
    title: "Saber",
    tagline: "Auras leap up and you slash them mid-air. Static bombs: don't even touch them.",
    howCamera:
      "Swipe your hand fast through the auras: the swipe cuts. Several in one swipe make a combo.",
    howFallback:
      "No camera: move the mouse or your finger fast over the auras. On a keyboard, the arrows move the hand.",
    mode: "Mode",
    classic: "Classic",
    arcade: "Arcade 60 s",
    combo: (count: number, bonus: number) => `Combo ×${count}  +${bonus}`,
    comboNote: (count: number) => `Swipe ×${count}`,
    sliced: "Auras slashed",
    bestCombo: "Best swipe",
    accuracy: "Accuracy",
    bombs: "Bombs",
  },
});

const MODE_KEY = "flow-aura:games:sable:mode";

function SableCanvas({ options }: { options: SableOptions }) {
  const { canvasRef } = useScene(() => new SableScene(), options);
  return <canvas ref={canvasRef} aria-hidden data-game-canvas="sable" className={CANVAS_CLASS} />;
}

export default function SableGame() {
  const t = useCopy(copy);
  const [mode, setMode] = useState<SableMode>("classic");

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferencia del dispositivo, después de hidratar
      if (window.localStorage.getItem(MODE_KEY) === "arcade") setMode("arcade");
    } catch {
      // Sin almacenamiento, queda el modo clásico.
    }
  }, []);

  const choose = useCallback((next: SableMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      // Dura la sesión.
    }
  }, []);

  const options = useMemo<SableOptions>(
    () => ({
      mode,
      labels: {
        combo: t.combo,
        comboNote: t.comboNote,
        sliced: t.sliced,
        bestCombo: t.bestCombo,
        accuracy: t.accuracy,
        bombs: t.bombs,
      },
    }),
    [mode, t],
  );
  const modes = useMemo(
    () => [
      { id: "classic" as const, label: t.classic },
      { id: "arcade" as const, label: t.arcade },
    ],
    [t],
  );

  return (
    <MotionStage
      slug={mode === "arcade" ? "sable-arcade" : "sable"}
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={1}
      pauseGesture="none"
      accent="#00ddb3"
    >
      <SableCanvas options={options} />
      <StageOptions label={t.mode} options={modes} value={mode} onChange={choose} />
    </MotionStage>
  );
}
