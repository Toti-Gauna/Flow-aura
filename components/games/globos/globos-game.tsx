"use client";

import { useCallback, useMemo, useState } from "react";

import { MotionStage, useMotionGame } from "@/components/games/motion/motion-stage";
import { useCopy } from "@/components/i18n/locale-provider";
import { defineCopy } from "@/lib/i18n/copy";

import { GlobosScene, type GlobosOptions } from "./globos-scene";
import { CANVAS_CLASS, useScene } from "../sable/kit/canvas";

const copy = defineCopy({
  es: {
    title: "Globos",
    tagline:
      "Para los más chicos: suben globos y los reventás con las manos. Acá no se pierde nunca.",
    howCamera:
      "Tocá los globos con cualquier mano. Pueden jugar dos: cada mano tiene su color. El globo estrella revienta a los de al lado.",
    howFallback:
      "Sin cámara: pasá el mouse o el dedo por los globos. Con teclado, las flechas mueven la mano.",
    left: "Celeste",
    right: "Rosa",
    note: (count: number) => (count === 1 ? "1 globo" : `${count} globos`),
    end: (count: number) => (count === 1 ? "¡Reventaste 1 globo!" : `¡Reventaste ${count} globos!`),
  },
  en: {
    title: "Balloons",
    tagline:
      "For the little ones: balloons float up and you pop them with your hands. You can't lose here.",
    howCamera:
      "Touch the balloons with either hand. Two can play: each hand has its colour. The star balloon pops its neighbours.",
    howFallback:
      "No camera: sweep the mouse or your finger over the balloons. On a keyboard, the arrows move the hand.",
    left: "Blue",
    right: "Pink",
    note: (count: number) => (count === 1 ? "1 balloon" : `${count} balloons`),
    end: (count: number) =>
      count === 1 ? "You popped 1 balloon!" : `You popped ${count} balloons!`,
  },
});

function GlobosCanvas({ options }: { options: GlobosOptions }) {
  const { canvasRef } = useScene(() => new GlobosScene(), options);
  return <canvas ref={canvasRef} aria-hidden data-game-canvas="globos" className={CANVAS_CLASS} />;
}

/** El cartel del final, arriba del de la carcasa: "¡Reventaste N globos!". */
function EndBanner({ text }: { text: string }) {
  const { phase } = useMotionGame();
  if (phase !== "over") return null;
  return (
    <p
      role="status"
      data-globos-end
      className="pointer-events-none absolute inset-x-0 top-[max(2rem,env(safe-area-inset-top),var(--safe-y))] z-10 px-6 text-center font-display text-[clamp(1.75rem,1rem+3.5vw,3.5rem)] leading-tight font-semibold text-white"
    >
      {text}
    </p>
  );
}

export default function GlobosGame() {
  const t = useCopy(copy);
  const [popped, setPopped] = useState(0);
  const onEnd = useCallback((count: number) => setPopped(count), []);
  const options = useMemo<GlobosOptions>(
    () => ({ labels: { left: t.left, right: t.right, note: t.note }, onEnd }),
    [t, onEnd],
  );
  return (
    <MotionStage
      slug="globos"
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={1}
      pauseGesture="none"
      accent="#f472b6"
    >
      <GlobosCanvas options={options} />
      <EndBanner text={t.end(popped)} />
    </MotionStage>
  );
}
