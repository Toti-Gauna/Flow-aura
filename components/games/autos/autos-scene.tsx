"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { PerspectiveCamera } from "three";

import type { MotionGame, MotionStat } from "@/components/games/motion/motion-stage";
import { GameCanvas, GradientEnvironment } from "@/components/games/motion/scene-kit";
import { EngineSound } from "@/components/games/motion/sound";
import {
  autodrive,
  createRace,
  kmh,
  RACE,
  RACE_EVENT,
  raceScore,
  resetRace,
  stepRace,
} from "@/lib/games/autos/race";

import { NIGHT, RaceWorld } from "./world";

export interface AutosLabels {
  nitro: string;
  near: (combo: number) => string;
  distance: string;
  topSpeed: string;
  nearMisses: string;
}

export interface AutosSceneProps {
  game: MotionGame;
  labels: AutosLabels;
  /** Donde la escena escribe la velocidad y el arco del velocímetro (sin re-render). */
  speedRef: RefObject<HTMLElement | null>;
  arcRef: RefObject<SVGCircleElement | null>;
}

const seedOf = (run: number) => 4001 + run * 6151;
/** Paso máximo de la simulación (s). */
const STEP = 1 / 30;
/** Velocidad a fondo de escala del velocímetro (km/h). */
export const GAUGE_MAX = 320;

function Race({ game, labels, speedRef, arcRef }: AutosSceneProps) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const world = useMemo(() => new RaceWorld(), []);
  const race = useMemo(() => createRace(seedOf(0)), []);
  const engine = useMemo(() => new EngineSound("car"), []);
  const shown = useRef({ score: -1, lives: -1, nitro: -1, combo: -1, speed: -1 });
  const live = useRef(game);
  useEffect(() => {
    live.current = game;
  });

  useEffect(() => () => world.dispose(), [world]);
  useEffect(() => () => engine.stop(), [engine]);

  const { run } = game;
  useEffect(() => {
    resetRace(race, seedOf(run));
    world.reset();
    shown.current = { score: -1, lives: -1, nitro: -1, combo: -1, speed: -1 };
  }, [run, race, world]);

  const sounding = game.playing && !game.muted;
  useEffect(() => {
    if (!sounding) return;
    engine.start();
    return () => engine.stop();
  }, [sounding, engine]);

  useFrame((frame, delta) => {
    const now = live.current;
    // Con pocos cuadros por segundo la carrera no va en cámara lenta: varios pasos cortos.
    const dt = Math.min(0.25, delta);
    let events = 0;
    for (let left = dt; left > 1e-5; left -= STEP) {
      const step = Math.min(STEP, left);
      if (now.playing) {
        const controls = now.controls.current;
        events |= stepRace(race, controls.steer, controls.boost, step);
      } else if (now.phase !== "paused" && now.phase !== "over") {
        // Detrás de los carteles el auto maneja solo.
        stepRace(race, autodrive(race), false, step, true);
      }
    }

    if (events & RACE_EVENT.crash) {
      world.crash(race);
      now.sound("crash");
      now.cue({ light: 0.4, rgb: "255,90,90" });
    }
    if (events & RACE_EVENT.near) {
      now.sound("coin");
      now.cue({
        text: `+${RACE.nearMissPoints * Math.min(RACE.maxCombo, race.combo)}`,
        light: 0.1,
        rgb: "253,224,71",
      });
    }
    if (events & RACE_EVENT.rail) now.sound("hit");
    if (events & RACE_EVENT.nitro) {
      now.sound("boost");
      now.cue({ light: 0.14, rgb: "125,211,252" });
    }

    world.update(race, dt, frame.clock.elapsedTime, camera, now.reducedMotion);
    const revs = race.speed / ((RACE.baseSpeed + RACE.extraSpeed) * RACE.nitroFactor);
    engine.set(revs, Math.min(1, revs * 0.9));

    if (now.playing || events) {
      const last = shown.current;
      const score = raceScore(race);
      const nitro = Math.round(race.nitro * 50) / 50;
      if (
        score !== last.score ||
        race.lives !== last.lives ||
        nitro !== last.nitro ||
        race.combo !== last.combo
      ) {
        last.score = score;
        last.lives = race.lives;
        last.nitro = nitro;
        last.combo = race.combo;
        now.setHud({
          score,
          lives: race.lives,
          maxLives: RACE.lives,
          meter: nitro,
          meterLabel: labels.nitro,
          note: race.combo > 0 ? labels.near(Math.min(RACE.maxCombo, race.combo)) : undefined,
        });
      }
      const speed = kmh(race.speed);
      if (speed !== last.speed) {
        last.speed = speed;
        if (speedRef.current) speedRef.current.textContent = String(speed);
        if (arcRef.current) {
          arcRef.current.style.strokeDashoffset = String(1 - Math.min(1, speed / GAUGE_MAX));
        }
      }
    }

    if (events & RACE_EVENT.over) {
      const stats: MotionStat[] = [
        { label: labels.distance, value: `${(race.s / 1000).toFixed(1)} km` },
        { label: labels.topSpeed, value: `${kmh(race.topSpeed)} km/h` },
        { label: labels.nearMisses, value: String(race.nearMisses) },
      ];
      now.finish({ score: raceScore(race), stats });
    }
  });

  return (
    <>
      <GradientEnvironment
        top={NIGHT.top}
        horizon={NIGHT.horizon}
        bottom="#030308"
        sun="#8fa6ff"
        sunDirection={[0.3, 0.6, 0.6]}
        accent={NIGHT.neon}
      />
      <fogExp2 attach="fog" args={[NIGHT.fog, NIGHT.fogDensity]} />
      <hemisphereLight args={["#5a6cc8", "#1a1024", 0.55]} />
      <directionalLight position={[-4, 9, 6]} intensity={0.9} color="#9fb4ff" />
      <primitive object={world.root} />
    </>
  );
}

/** La escena 3D de Autos (carga diferida: acá vive three.js). */
export default function AutosScene(props: AutosSceneProps) {
  const { phase } = props.game;
  return (
    <GameCanvas active={phase !== "paused"} camera={{ fov: 60, near: 0.3, far: 2000 }}>
      <Race {...props} />
    </GameCanvas>
  );
}
