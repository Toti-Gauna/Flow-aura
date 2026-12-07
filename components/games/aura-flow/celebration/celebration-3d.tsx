"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Object3D,
  Shape,
  type InstancedMesh,
} from "three";

import {
  burstParticles,
  CELEBRATION_MS,
  particleAt,
  type BurstParticle,
} from "@/lib/games/aura-flow/celebration";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";

/**
 * Celebración 3D (tiers ultra y high): una explosión de partículas de luz del color del
 * aura y estrellas doradas que giran y caen. Todo con mallas instanciadas (dos draw calls).
 * Se carga bajo demanda: three.js no entra en el bundle de la TV hasta que se usa.
 */

const STARS_PER_EARNED = 14;
const GOLD = "#ffc44d";

function starShape(): Shape {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 1 : 0.45;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function Burst({
  particles,
  geometry,
  size,
  additive,
  color,
}: {
  particles: readonly BurstParticle[];
  geometry: IcosahedronGeometry | ExtrudeGeometry;
  size: number;
  additive: boolean;
  color?: string;
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const start = useRef<number | null>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const tint = new Color();
    particles.forEach((p, i) => {
      mesh.setColorAt(i, tint.set(color ?? AURA_PALETTE[p.color]!.hex));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [particles, color]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    start.current ??= clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const fade = Math.max(0, 1 - Math.max(0, t - 3.5) / 2.5);
    particles.forEach((p, i) => {
      const [x, y, z] = particleAt(p, t);
      dummy.position.set(x, y - 1, z);
      dummy.rotation.set(t * p.spin * 0.5, t * p.spin, 0);
      dummy.scale.setScalar(t < p.delay ? 0 : size * p.size * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, particles.length]} frustumCulled={false}>
      {additive ? (
        <meshBasicMaterial
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      ) : (
        <meshStandardMaterial
          metalness={0.6}
          roughness={0.25}
          emissive={GOLD}
          emissiveIntensity={0.6}
        />
      )}
    </instancedMesh>
  );
}

export default function Celebration3D({
  particles,
  stars,
  seed,
  onDone,
}: {
  particles: number;
  stars: number;
  seed: number;
  onDone?: () => void;
}) {
  const light = useMemo(
    () => burstParticles(particles, AURA_PALETTE.length, seed),
    [particles, seed],
  );
  const golden = useMemo(
    () => burstParticles(Math.max(1, stars) * STARS_PER_EARNED, 1, seed ^ 0x5bd1e995),
    [stars, seed],
  );
  const sphere = useMemo(() => new IcosahedronGeometry(0.09, 0), []);
  const star = useMemo(() => {
    const geometry = new ExtrudeGeometry(starShape(), { depth: 0.18, bevelEnabled: false });
    geometry.center();
    return geometry;
  }, []);

  useEffect(
    () => () => {
      sphere.dispose();
      star.dispose();
    },
    [sphere, star],
  );

  useEffect(() => {
    const id = window.setTimeout(() => onDone?.(), CELEBRATION_MS);
    return () => window.clearTimeout(id);
  }, [onDone]);

  return (
    <div aria-hidden data-celebration="3d" className="pointer-events-none absolute inset-0">
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}
        camera={{ position: [0, 0, 14], fov: 50 }}
        fallback={null}
      >
        <ambientLight intensity={0.5} />
        <pointLight position={[0, 6, 10]} intensity={120} color="#ffffff" />
        <Burst particles={light} geometry={sphere} size={1} additive />
        <Burst particles={golden} geometry={star} size={0.32} additive={false} color={GOLD} />
      </Canvas>
    </div>
  );
}
