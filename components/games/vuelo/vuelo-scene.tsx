"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { PerspectiveCamera } from "three";

import type { MotionGame, MotionStat } from "@/components/games/motion/motion-stage";
import { GameCanvas, GradientEnvironment } from "@/components/games/motion/scene-kit";
import { EngineSound } from "@/components/games/motion/sound";
import {
  autopilot,
  comboMultiplier,
  createFlight,
  FLIGHT,
  FLIGHT_EVENT,
  flightScore,
  resetFlight,
  stepFlight,
} from "@/lib/games/vuelo/flight";

import { FlightWorld, PALETTES } from "./world";

export interface VueloLabels {
  fuel: string;
  combo: (multiplier: number) => string;
  rings: string;
  bestCombo: string;
  distance: string;
  speedUnit: string;
  altitudeUnit: string;
}

export interface VueloSceneProps {
  game: MotionGame;
  labels: VueloLabels;
  /** Donde la escena escribe la velocidad y la altura (sin re-render). */
  speedRef: RefObject<HTMLElement | null>;
  altitudeRef: RefObject<HTMLElement | null>;
}

const seedOf = (run: number) => 1009 + run * 7919;
/** Paso máximo de la simulación (s). */
const STEP = 1 / 30;

function Flight({ game, labels, speedRef, altitudeRef }: VueloSceneProps) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const world = useMemo(() => new FlightWorld(), []);
  const flight = useMemo(() => createFlight(seedOf(0)), []);
  const engine = useMemo(() => new EngineSound("prop"), []);
  const stick = useMemo(() => ({ roll: 0, pitch: 0 }), []);
  const shown = useRef({ score: -1, lives: -1, fuel: -1, combo: -1, tick: 0 });
  const live = useRef(game);
  useEffect(() => {
    live.current = game;
  });

  useEffect(() => () => world.dispose(), [world]);
  useEffect(() => () => engine.stop(), [engine]);

  // Partida nueva: otro recorrido y otra hora del día.
  const { run } = game;
  useEffect(() => {
    resetFlight(flight, seedOf(run));
    world.reset(flight);
    world.setPalette(Math.max(0, run - 1));
    shown.current = { score: -1, lives: -1, fuel: -1, combo: -1, tick: 0 };
  }, [run, flight, world]);

  const sounding = game.playing && !game.muted;
  useEffect(() => {
    if (!sounding) return;
    engine.start();
    return () => engine.stop();
  }, [sounding, engine]);

  useFrame((frame, delta) => {
    const now = live.current;
    // Con pocos cuadros por segundo la partida no va en cámara lenta: varios pasos cortos.
    const dt = Math.min(0.25, delta);
    let events = 0;
    for (let left = dt; left > 1e-5; left -= STEP) {
      const step = Math.min(STEP, left);
      if (now.playing) {
        const controls = now.controls.current;
        events |= stepFlight(flight, controls.steer, controls.pitch, step);
      } else if (now.phase !== "paused" && now.phase !== "over") {
        // Detrás de los carteles el avión vuela solo.
        autopilot(flight, stick);
        stepFlight(flight, stick.roll, stick.pitch, step, true);
      }
    }

    if (events & (FLIGHT_EVENT.ring | FLIGHT_EVENT.gold)) {
      const gold = (events & FLIGHT_EVENT.gold) !== 0;
      world.burst(flight, gold);
      now.sound(gold ? "coin" : "ring");
      now.cue({
        text: `+${FLIGHT.ringPoints * comboMultiplier(flight.combo) * (gold ? 3 : 1)}`,
        light: gold ? 0.26 : 0.12,
        rgb: gold ? "253,224,71" : "186,230,253",
      });
    }
    if (events & FLIGHT_EVENT.miss) now.sound("miss");
    if (events & FLIGHT_EVENT.crash) {
      now.sound("crash");
      now.cue({ light: 0.45, rgb: "255,90,90" });
    }

    world.update(flight, dt, frame.clock.elapsedTime, camera, now.reducedMotion);
    engine.set(
      (flight.speed - FLIGHT.baseSpeed) / (FLIGHT.extraSpeed * FLIGHT.boostFactor),
      Math.min(1, flight.speed / 100),
    );

    if (now.playing || events) {
      const last = shown.current;
      const score = flightScore(flight);
      const fuel = Math.round(flight.fuel * 50) / 50;
      if (
        score !== last.score ||
        flight.lives !== last.lives ||
        fuel !== last.fuel ||
        flight.combo !== last.combo
      ) {
        last.score = score;
        last.lives = flight.lives;
        last.fuel = fuel;
        last.combo = flight.combo;
        now.setHud({
          score,
          lives: flight.lives,
          maxLives: FLIGHT.lives,
          meter: fuel,
          meterLabel: labels.fuel,
          note: flight.combo > 1 ? labels.combo(comboMultiplier(flight.combo)) : undefined,
        });
      }
      if (++last.tick % 6 === 0) {
        if (speedRef.current) speedRef.current.textContent = String(Math.round(flight.speed * 6));
        if (altitudeRef.current) {
          altitudeRef.current.textContent = String(Math.round(flight.y * 10));
        }
      }
    }

    if (events & FLIGHT_EVENT.over) {
      const stats: MotionStat[] = [
        { label: labels.rings, value: String(flight.rings) },
        { label: labels.bestCombo, value: `×${comboMultiplier(flight.bestCombo)}` },
        { label: labels.distance, value: `${(flight.d / 600).toFixed(1)} km` },
      ];
      now.finish({ score: flightScore(flight), stats });
    }
  });

  const palette = PALETTES[Math.max(0, run - 1) % PALETTES.length]!;
  return (
    <>
      <GradientEnvironment
        top={palette.top}
        horizon={palette.horizon}
        bottom={palette.deep}
        sun={palette.sun}
        sunDirection={palette.sunDir}
      />
      <hemisphereLight args={[palette.sky, palette.ground, 0.9]} />
      <directionalLight position={palette.sunDir} intensity={2.4} color={palette.sun} />
      <primitive object={world.root} />
    </>
  );
}

/** La escena 3D de Vuelo (carga diferida: acá vive three.js). */
export default function VueloScene(props: VueloSceneProps) {
  const { phase } = props.game;
  return (
    <GameCanvas active={phase !== "paused"} camera={{ fov: 60, near: 0.5, far: 2400 }}>
      <Flight {...props} />
    </GameCanvas>
  );
}
