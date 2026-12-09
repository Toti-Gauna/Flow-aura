"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { Color, IcosahedronGeometry, type Mesh, type ShaderMaterial } from "three";

import type { AuraPalette } from "@/lib/aura/extract";

import { SIMPLEX_3D } from "./shaders/simplex";

export interface AuraOrbProps {
  palette: AuraPalette;
  /** Enfocado o elegido: se agita más y brilla. */
  active?: boolean;
  paused?: boolean;
  onReady?: () => void;
}

const VERTEX = /* glsl */ `
  ${SIMPLEX_3D}
  uniform float uTime;
  uniform float uEnergy;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vNoise;

  void main() {
    float speed = 0.22 + uEnergy * 0.45;
    float n = snoise(normal * 1.05 + vec3(uTime * speed));
    float detail = snoise(normal * 2.4 - vec3(uTime * speed * 1.6)) * 0.2;
    vNoise = n + detail;
    vec3 displaced = position + normal * vNoise * (0.06 + uEnergy * 0.07);
    vec4 world = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-world.xyz);
    gl_Position = projectionMatrix * world;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform float uEnergy;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vNoise;

  void main() {
    float t = clamp(vNoise * 0.5 + 0.5, 0.0, 1.0);
    vec3 base = mix(uColorA, uColorB, smoothstep(0.15, 0.7, t));
    base = mix(base, uColorC, smoothstep(0.55, 1.0, t) * 0.8);
    // Luz desde arriba a la izquierda y borde de luz (fresnel) del color del aura.
    float light = clamp(dot(vNormal, normalize(vec3(-0.4, 0.7, 0.6))), 0.0, 1.0);
    float rim = pow(1.0 - clamp(dot(vNormal, vView), 0.0, 1.0), 2.4);
    vec3 color = base * (0.42 + light * 0.75) + uColorB * rim * (0.9 + uEnergy * 0.8);
    color += vec3(1.0) * pow(light, 18.0) * 0.55;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const geometry = new IcosahedronGeometry(1, 48);

/** Desfase del ruido por perfil: cada orbe late distinto, siempre igual. */
function phase(hex: string): number {
  return (Number.parseInt(hex.slice(1, 7), 16) % 997) / 100;
}

function Orb({ palette, active = false, onReady }: Omit<AuraOrbProps, "paused">) {
  const mesh = useRef<Mesh>(null);
  const shader = useRef<ShaderMaterial>(null);
  const ready = useRef(false);
  const [uniforms] = useState(() => ({
    uTime: { value: phase(palette[0]) },
    uEnergy: { value: 0 },
    uColorA: { value: new Color(palette[0]) },
    uColorB: { value: new Color(palette[1]) },
    uColorC: { value: new Color(palette[2]) },
  }));

  useEffect(() => {
    const material = shader.current;
    if (!material) return;
    material.uniforms.uColorA?.value.set(palette[0]);
    material.uniforms.uColorB?.value.set(palette[1]);
    material.uniforms.uColorC?.value.set(palette[2]);
  }, [palette]);

  useFrame((_, delta) => {
    const material = shader.current;
    const sphere = mesh.current;
    if (!material || !sphere) return;
    const step = Math.min(delta, 0.05);
    const time = material.uniforms.uTime;
    const energy = material.uniforms.uEnergy;
    if (time && energy) {
      time.value += step;
      energy.value += ((active ? 1 : 0) - energy.value) * 0.08;
      sphere.rotation.x = Math.sin(time.value * 0.3) * 0.15;
    }
    sphere.rotation.y += step * (0.18 + (active ? 0.5 : 0));
    if (!ready.current) {
      ready.current = true;
      onReady?.();
    }
  });

  return (
    <mesh ref={mesh} geometry={geometry}>
      <shaderMaterial
        ref={shader}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        uniforms={uniforms}
      />
    </mesh>
  );
}

/** Orbe del aura de un perfil (esfera con ruido y borde de luz). Se carga bajo demanda. */
export default function AuraOrb({ paused = false, ...props }: AuraOrbProps) {
  return (
    <Canvas
      aria-hidden
      frameloop={paused ? "never" : "always"}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0, 3.7], fov: 40 }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Orb {...props} />
    </Canvas>
  );
}
