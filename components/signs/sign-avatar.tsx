"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/components/motion";
import { SceneBoundary } from "@/components/three/scene-boundary";
import { hasWebGL } from "@/components/three/use-scene-mode";
import { useCapability, useCapabilitySettled } from "@/lib/device";
import { createPoseFollower, gazeAt, idleMotion, STILL } from "@/lib/signs/animate";
import { characterById, type CharacterId } from "@/lib/signs/characters";
import { solveSkeleton } from "@/lib/signs/skeleton";
import type { BodyPose } from "@/lib/signs/types";
import { cn } from "@/lib/utils/cn";
import { useHydrated } from "@/lib/utils/use-hydrated";

import { drawAvatar } from "./draw-2d";

const Avatar3D = lazy(() => import("./sign-avatar-3d"));

export interface SignAvatarProps {
  character: CharacterId;
  /** La pose de este instante. Se llama en cada cuadro: tiene que ser barata y estable. */
  sample: () => BodyPose;
  /** Nombre accesible del dibujo ("Mora haciendo señas"). */
  label: string;
  className?: string;
}

/**
 * El personaje que seña. En dispositivos con GPU se ve en 3D (escena de carga diferida); en
 * `lite`, sin WebGL o mientras la escena baja, el mismo esqueleto se dibuja en 2D. Con
 * movimiento reducido no respira ni parpadea, pero las señas se reproducen igual: son el
 * contenido, no un adorno.
 */
export function SignAvatar({ character, sample, label, className }: SignAvatarProps) {
  const hydrated = useHydrated();
  const capability = useCapability();
  const settled = useCapabilitySettled();
  const reduce = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const want3d = hydrated && settled && capability !== "lite" && !failed && hasWebGL();
  const show3d = want3d && ready;

  const latest = useRef(sample);
  useEffect(() => {
    latest.current = sample;
  });

  return (
    <div
      role="img"
      aria-label={label}
      data-sign-avatar={character}
      data-scene={show3d ? "3d" : "2d"}
      className={cn("relative overflow-hidden", className)}
    >
      {!show3d && <Avatar2D character={character} sample={latest} idle={!reduce} />}
      {want3d && (
        <SceneBoundary onError={() => setFailed(true)}>
          <Suspense fallback={null}>
            <div
              className="absolute inset-0 transition-opacity duration-(--duration-base)"
              style={{ opacity: ready ? 1 : 0 }}
            >
              <Avatar3D
                character={character}
                sample={latest}
                idle={!reduce}
                detail={capability === "balanced" ? "low" : "high"}
                onReady={() => setReady(true)}
              />
            </div>
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  );
}

function Avatar2D({
  character,
  sample,
  idle,
}: {
  character: CharacterId;
  sample: React.RefObject<() => BodyPose>;
  idle: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const definition = characterById(character);
    let frame = 0;
    let previous = performance.now();
    const follower = createPoseFollower();
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width === 0 || height === 0) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      const dt = (now - previous) / 1000;
      previous = now;
      const target = sample.current();
      const pose = follower.step(target, dt);
      drawAvatar(ctx, canvas.width, canvas.height, {
        character: definition,
        skeleton: solveSkeleton(pose),
        face: pose.face,
        gaze: gazeAt(pose),
        idle: idle ? idleMotion(now / 1000) : STILL,
      });
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [character, sample, idle]);

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />;
}
