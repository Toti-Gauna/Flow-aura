"use client";

import { lazy, Suspense, useRef } from "react";

import {
  MotionSceneNotice,
  MotionStage,
  useMotionGame,
} from "@/components/games/motion/motion-stage";
import { useGameScene } from "@/components/games/motion/use-game-scene";
import { useCopy } from "@/components/i18n/locale-provider";
import { defineCopy } from "@/lib/i18n/copy";

import type { AutosLabels } from "./autos-scene";

// three.js y la escena se bajan recién al abrir el juego: no pesan en el JS inicial.
const AutosScene = lazy(() => import("./autos-scene"));

const copy = defineCopy({
  es: {
    title: "Autos",
    tagline: "Autopista de noche, ciudad de neón. Pasá el tránsito bien finito para cargar nitro.",
    howCamera:
      "Agarrá un volante en el aire con las dos manos y giralo. Empujá las manos hacia la pantalla para el nitro.",
    howFallback:
      "Sin cámara: flechas o A/D para doblar y Espacio para el nitro. También con el mouse apretado o el dedo.",
    labels: {
      nitro: "Nitro",
      near: (combo: number) => `Finito ×${combo}`,
      distance: "Distancia",
      topSpeed: "Velocidad máxima",
      nearMisses: "Pasadas finitas",
    } satisfies AutosLabels,
    speed: "Velocidad",
  },
  en: {
    title: "Racing",
    tagline: "A highway at night, a neon city. Pass traffic really close to charge nitro.",
    howCamera:
      "Hold a steering wheel in the air with both hands and turn it. Push your hands towards the screen for nitro.",
    howFallback:
      "No camera: arrow keys or A/D to steer and Space for nitro. Also with the mouse held down or a finger.",
    labels: {
      nitro: "Nitro",
      near: (combo: number) => `Close call ×${combo}`,
      distance: "Distance",
      topSpeed: "Top speed",
      nearMisses: "Close calls",
    },
    speed: "Speed",
  },
});

/** Largo del arco del velocímetro (270° de un círculo de radio 42, con pathLength 1). */
const ARC = 0.75;

function Scene() {
  const t = useCopy(copy);
  const game = useMotionGame();
  const mode = useGameScene();
  const speedRef = useRef<HTMLSpanElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const inGame = game.phase === "playing" || game.phase === "countdown";
  if (mode === "wait") return null;
  if (mode === "2d") return <MotionSceneNotice />;
  return (
    <>
      <Suspense fallback={null}>
        <AutosScene game={game} labels={t.labels} speedRef={speedRef} arcRef={arcRef} />
      </Suspense>
      {/* Velocímetro: la escena mueve el arco y el número sin re-renderizar. */}
      <div
        aria-hidden
        className="pointer-events-none absolute right-[max(1.5rem,var(--safe-x))] bottom-[max(1.5rem,env(safe-area-inset-bottom),var(--safe-y))] z-[1] grid size-[clamp(8.5rem,20vmin,12rem)] place-items-center transition-opacity duration-(--duration-base)"
        style={{ opacity: inGame ? 1 : 0 }}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full rotate-[135deg]">
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="rgb(255 255 255 / 0.14)"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={1 / ARC}
            strokeDasharray={`1 ${1 / ARC}`}
          />
          <circle
            ref={arcRef}
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="var(--stage-accent)"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={1 / ARC}
            strokeDasharray={`1 ${1 / ARC}`}
            style={{ strokeDashoffset: 1 }}
          />
        </svg>
        <div className="flex flex-col items-center">
          <span
            ref={speedRef}
            className="font-display text-[clamp(2rem,1.4rem+2.4vw,3.25rem)] leading-none font-semibold text-white tabular-nums"
          >
            0
          </span>
          <span className="mt-1 text-[0.6875rem] font-semibold tracking-[0.22em] text-white/60 uppercase">
            km/h
          </span>
        </div>
      </div>
    </>
  );
}

/** Autos: la autopista de noche, con las manos como volante. */
export function AutosGame() {
  const t = useCopy(copy);
  return (
    <MotionStage
      slug="autos"
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={2}
      pauseGesture="none"
      accent="#ff6a3d"
    >
      <Scene />
    </MotionStage>
  );
}
