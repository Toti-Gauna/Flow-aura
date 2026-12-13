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

import type { VueloLabels } from "./vuelo-scene";

// three.js y la escena se bajan recién al abrir el juego: no pesan en el JS inicial.
const VueloScene = lazy(() => import("./vuelo-scene"));

const copy = defineCopy({
  es: {
    title: "Vuelo",
    tagline: "Pilotá entre aros de luz sobre un fiordo. Cada aro carga combustible y acelera.",
    howCamera:
      "Agarrá los mandos en el aire con las dos manos: girá para inclinar el avión y subilas o bajalas para trepar o picar.",
    howFallback:
      "Sin cámara: flechas o WASD para inclinar y trepar. También con el mouse apretado o el dedo.",
    labels: {
      fuel: "Combustible",
      combo: (multiplier: number) => `Combo ×${multiplier}`,
      rings: "Aros",
      bestCombo: "Mejor combo",
      distance: "Distancia",
      speedUnit: "km/h",
      altitudeUnit: "m",
    } satisfies VueloLabels,
    speed: "Velocidad",
    altitude: "Altura",
  },
  en: {
    title: "Flight",
    tagline: "Fly through rings of light over a fjord. Every ring refuels you and speeds you up.",
    howCamera:
      "Hold the yoke in the air with both hands: turn it to bank the plane and raise or lower your hands to climb or dive.",
    howFallback:
      "No camera: arrow keys or WASD to bank and climb. Also with the mouse held down or a finger.",
    labels: {
      fuel: "Fuel",
      combo: (multiplier: number) => `Combo ×${multiplier}`,
      rings: "Rings",
      bestCombo: "Best combo",
      distance: "Distance",
      speedUnit: "km/h",
      altitudeUnit: "m",
    },
    speed: "Speed",
    altitude: "Altitude",
  },
});

function Scene() {
  const t = useCopy(copy);
  const game = useMotionGame();
  const mode = useGameScene();
  const speedRef = useRef<HTMLSpanElement>(null);
  const altitudeRef = useRef<HTMLSpanElement>(null);
  const inGame = game.phase === "playing" || game.phase === "countdown";
  if (mode === "wait") return null;
  if (mode === "2d") return <MotionSceneNotice />;
  return (
    <>
      <Suspense fallback={null}>
        <VueloScene game={game} labels={t.labels} speedRef={speedRef} altitudeRef={altitudeRef} />
      </Suspense>
      {/* Instrumentos: la escena escribe los números sin re-renderizar. */}
      <dl
        aria-hidden
        className="pointer-events-none absolute right-[max(1.5rem,var(--safe-x))] bottom-[max(1.5rem,env(safe-area-inset-bottom),var(--safe-y))] z-[1] flex gap-8 text-right transition-opacity duration-(--duration-base)"
        style={{ opacity: inGame ? 1 : 0 }}
      >
        <div className="flex flex-col">
          <dt className="text-[0.6875rem] font-semibold tracking-[0.22em] text-white/60 uppercase">
            {t.altitude}
          </dt>
          <dd className="font-display text-title leading-none font-semibold text-white tabular-nums">
            <span ref={altitudeRef}>0</span>
            <span className="ml-1 text-caption font-semibold text-white/60">
              {t.labels.altitudeUnit}
            </span>
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-[0.6875rem] font-semibold tracking-[0.22em] text-white/60 uppercase">
            {t.speed}
          </dt>
          <dd className="font-display text-title leading-none font-semibold text-white tabular-nums">
            <span ref={speedRef}>0</span>
            <span className="ml-1 text-caption font-semibold text-white/60">
              {t.labels.speedUnit}
            </span>
          </dd>
        </div>
      </dl>
    </>
  );
}

/** Vuelo: el avión entre aros de luz, con las manos como mandos. */
export function VueloGame() {
  const t = useCopy(copy);
  return (
    <MotionStage
      slug="vuelo"
      title={t.title}
      tagline={t.tagline}
      howCamera={t.howCamera}
      howFallback={t.howFallback}
      hands={2}
      pauseGesture="none"
      accent="#7dd3fc"
    >
      <Scene />
    </MotionStage>
  );
}
