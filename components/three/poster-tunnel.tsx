"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  type Group,
  type Mesh,
  type Object3D,
  type Texture,
} from "three";

import { tunnelLayout, TUNNEL } from "@/lib/three/tunnel";

export interface PosterTunnelProps {
  posters: readonly string[];
  /** Colores de relleno mientras cargan los pósters (el aura de cada título). */
  tints: readonly string[];
  /** La escena está quieta (fuera de pantalla): no se dibuja. */
  paused?: boolean;
  /** Primer cuadro dibujado: la versión 2D de abajo puede desvanecerse. */
  onReady?: () => void;
}

const geometry = new PlaneGeometry(TUNNEL.posterWidth, TUNNEL.posterWidth * 1.5);

/** Color del aura apagado: el lugar del póster mientras carga. */
const dim = (hex: string | undefined) => new Color(hex ?? "#1b1b26").multiplyScalar(0.35);

function materialOf(child: Object3D): MeshBasicMaterial | null {
  const material = (child as Mesh).material;
  return material instanceof MeshBasicMaterial ? material : null;
}

function Tunnel({ posters, tints, onReady }: Omit<PosterTunnelProps, "paused">) {
  const group = useRef<Group>(null);
  const ready = useRef(false);
  const slots = useMemo(() => tunnelLayout(TUNNEL.count), []);

  // Pósters como texturas (TMDB manda CORS abierto; los del mock son locales).
  useEffect(() => {
    const root = group.current;
    if (!root || posters.length === 0) return;
    const loader = new TextureLoader().setCrossOrigin("anonymous");
    const loaded = new Set<Texture>();
    let alive = true;
    root.children.forEach((child, index) => {
      const url = posters[index % posters.length];
      if (!url) return;
      loader.load(url, (texture) => {
        const material = materialOf(child);
        if (!alive || !material) return void texture.dispose();
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 4;
        loaded.add(texture);
        material.map = texture;
        material.color.set("#ffffff");
        material.needsUpdate = true;
      });
    });
    return () => {
      alive = false;
      loaded.forEach((texture) => texture.dispose());
    };
  }, [posters]);

  useFrame((state, delta) => {
    const root = group.current;
    if (!root) return;
    const step = Math.min(delta, 0.05) * TUNNEL.speed;
    root.children.forEach((child) => {
      child.position.z += step;
      if (child.position.z > TUNNEL.cameraZ + 1) child.position.z -= TUNNEL.length;
      // Aparecen desde la oscuridad y se desvanecen justo antes de pasar la cámara.
      const far = (child.position.z + TUNNEL.length - TUNNEL.cameraZ) / 10;
      const near = (TUNNEL.cameraZ + 0.6 - child.position.z) / 2.4;
      const material = materialOf(child);
      if (material) material.opacity = Math.max(0, Math.min(1, far, near));
    });
    // La cámara sigue un poco al puntero: el túnel tiene profundidad de verdad.
    const { camera, pointer } = state;
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.04;
    camera.position.y += (pointer.y * 0.55 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, -TUNNEL.length / 2);
    if (!ready.current) {
      ready.current = true;
      onReady?.();
    }
  });

  return (
    <group ref={group}>
      {slots.map((slot, index) => (
        <mesh
          key={index}
          geometry={geometry}
          position={[slot.x, slot.y, slot.z]}
          rotation={[slot.rotationX, slot.rotationY, slot.rotationZ]}
        >
          <meshBasicMaterial
            color={dim(tints[index % Math.max(1, tints.length)])}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Túnel de pósters (landing, tiers con WebGL): los pósters del catálogo flotan en espiral
 * alrededor de la cámara, que avanza sin fin y sigue al puntero. Se carga bajo demanda.
 */
export default function PosterTunnel({ paused = false, ...props }: PosterTunnelProps) {
  return (
    <Canvas
      aria-hidden
      frameloop={paused ? "never" : "always"}
      dpr={[1, 1.6]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, TUNNEL.cameraZ], fov: 62, near: 0.1, far: 80 }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Tunnel {...props} />
    </Canvas>
  );
}
