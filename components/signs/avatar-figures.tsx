"use client";

/**
 * Los cuerpos y las caras de los personajes en 3D: Mora (muñeca de trapo) y Chapita
 * (robotito de hojalata). Piezas procedurales con materiales de tela, lana y metal; sin
 * modelos externos. Las mueve `sign-avatar-3d.tsx`.
 */
import { useEffect, useMemo, type RefObject } from "react";
import {
  Color,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Vector2,
  type Group,
  type Mesh,
  type Texture,
} from "three";

import type { Gaze, IdleMotion } from "@/lib/signs/animate";
import { BODY } from "@/lib/signs/body";
import type { Character } from "@/lib/signs/characters";
import type { FacePose } from "@/lib/signs/types";

import {
  backdropTexture,
  dialTexture,
  patchTexture,
  slabGeometry,
  weaveNormalMap,
  yarnNormalMap,
} from "./avatar-kit";

/** Texturas procedurales de un personaje (se generan una vez, al montar la escena). */
export interface Textures {
  readonly yarn: Texture;
  readonly weave: Texture;
  readonly patch: Texture;
  readonly dial: Texture;
  readonly backdrop: Texture;
}

export function useTextures(character: Character): Textures {
  const textures = useMemo<Textures>(() => {
    const { palette } = character;
    return {
      yarn: yarnNormalMap(),
      weave: weaveNormalMap(),
      patch: patchTexture(palette.bodyAccent, palette.detail),
      dial: dialTexture(palette.bodyAccent, palette.ink),
      backdrop: backdropTexture(palette.backdrop),
    };
  }, [character]);
  useEffect(
    () => () => {
      for (const texture of Object.values(textures)) texture.dispose();
    },
    [textures],
  );
  return textures;
}

/** Repite una textura compartida sin tocar las otras que la usan. */
function repeated(texture: Texture, x: number, y: number): Texture {
  const copy = texture.clone();
  copy.wrapS = RepeatWrapping;
  copy.wrapT = RepeatWrapping;
  copy.repeat.set(x, y);
  copy.needsUpdate = true;
  return copy;
}

/* ── Cara ───────────────────────────────────────────────────────────────────────── */

/** Las piezas de la cara que se mueven en cada cuadro. */
export interface FaceRefs {
  readonly eyesRef: RefObject<Group | null>;
  readonly browLeftRef: RefObject<Mesh | null>;
  readonly browRightRef: RefObject<Mesh | null>;
  readonly smileRef: RefObject<Mesh | null>;
  readonly mouthRef: RefObject<Group | null>;
}

export interface FaceNodes {
  readonly eyes: Group | null;
  readonly brows: readonly [Mesh | null, Mesh | null];
  readonly smile: Mesh | null;
  readonly mouth: Group | null;
}

/** Altura de los rasgos sobre la cara: cada personaje dice dónde está su superficie. */
type Surface = (x: number, y: number) => number;

const RAGDOLL_SURFACE: Surface = (x, y) =>
  0.94 * Math.sqrt(Math.max(0, BODY.headRadius ** 2 - x * x - (y / 0.97) ** 2));
/** Pantalla de Chapita: una losa redondeada casi plana delante del casco. */
const SCREEN = { z: 0.256, half: [0.3, 0.205, 0.05] as const } as const;
const ROBOT_SURFACE: Surface = () => SCREEN.z + SCREEN.half[2] - 0.002;

const BROW = { x: 0.13, y: 0.115 } as const;
const MOUTH_Y = -0.15;

/** Ojos con brillo, cejas, boca y mejillas. `poseFace` los mueve en cada cuadro. */
export function Face({
  character,
  eyesRef,
  browLeftRef,
  browRightRef,
  smileRef,
  mouthRef,
}: FaceRefs & { character: Character }) {
  const { palette } = character;
  const robot = character.kind === "robot";
  const surface = robot ? ROBOT_SURFACE : RAGDOLL_SURFACE;
  const ink = <meshStandardMaterial color={palette.ink} roughness={0.35} />;
  return (
    <group>
      <group ref={eyesRef}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.125, 0.02, surface(side * 0.125, 0.02)]}>
            <mesh scale={robot ? [0.04, 0.06, 0.016] : [0.044, 0.057, 0.02]}>
              <sphereGeometry args={[1, 20, 14]} />
              {ink}
            </mesh>
            <mesh position={[0.015, 0.022, 0.016]} scale={0.014}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[-0.012, -0.02, 0.016]} scale={0.0075}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>
      {[-1, 1].map((side, index) => (
        <mesh
          key={side}
          ref={index === 0 ? browLeftRef : browRightRef}
          position={[side * BROW.x, BROW.y, surface(side * BROW.x, BROW.y) + 0.004]}
        >
          <torusGeometry args={[0.06, robot ? 0.012 : 0.0135, 8, 16, 1.5]} />
          {ink}
        </mesh>
      ))}
      <mesh ref={smileRef} position={[0, MOUTH_Y, surface(0, MOUTH_Y)]} rotation-z={Math.PI}>
        <torusGeometry args={[0.072, 0.0135, 8, 24, Math.PI]} />
        {ink}
      </mesh>
      <group ref={mouthRef} position={[0, MOUTH_Y - 0.015, surface(0, MOUTH_Y) - 0.004]}>
        <mesh scale={[1, 1, 0.3]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color="#5b1f33" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.42, 0.18]} scale={[0.62, 0.42, 0.2]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#f07f8c" roughness={0.6} />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.2, -0.075, surface(side * 0.2, -0.075) - (robot ? 0.002 : 0.012)]}
          scale={[0.052, 0.034, 0.012]}
        >
          <sphereGeometry args={[1, 14, 10]} />
          {robot ? (
            <meshStandardMaterial
              color={palette.cheek}
              emissive={palette.cheek}
              emissiveIntensity={0.55}
            />
          ) : (
            <meshBasicMaterial color={palette.cheek} transparent opacity={0.6} />
          )}
        </mesh>
      ))}
    </group>
  );
}

export function poseFace(nodes: FaceNodes, face: FacePose, idle: IdleMotion, gaze: Gaze): void {
  const { eyes, smile, mouth } = nodes;
  if (eyes) {
    // Se achican al parpadear y con la sonrisa grande; miran hacia la mano que deletrea.
    const open = (1 - idle.blink) * (1 - Math.max(0, face.smile - 0.6) * 0.45);
    eyes.scale.y = Math.max(0.08, open);
    eyes.position.x = Math.sin(gaze.yaw) * 0.05;
    eyes.position.y = -Math.sin(gaze.pitch) * 0.035 + face.brows * 0.008;
  }
  const lift = face.brows * 0.04;
  const furrow = Math.max(0, -face.brows);
  nodes.brows.forEach((brow, index) => {
    if (!brow) return;
    const side = index === 0 ? -1 : 1;
    brow.position.y = BROW.y + lift - furrow * 0.012;
    brow.position.x = side * (BROW.x - furrow * 0.014);
    // El arco de la ceja centrado arriba; ceño: baja el extremo de adentro. Tristeza: el de afuera.
    brow.rotation.z = Math.PI / 2 - 0.75 + side * (furrow * 0.42 - face.browTilt * 0.45);
    brow.scale.y = 1 - furrow * 0.35 + Math.max(0, face.brows) * 0.15;
  });
  if (smile) {
    const width = 1 - face.round * 0.45;
    // El arco se aplana a cero y se invierte para la boca hacia abajo.
    const curve = Math.abs(face.smile) < 0.1 ? 0.1 * Math.sign(face.smile || 1) : face.smile;
    smile.scale.set(width, curve * (1 - face.open * 0.7), 1);
    smile.position.y = MOUTH_Y + curve * 0.028 + face.open * 0.012;
    smile.visible = face.open < 0.75 || face.round < 0.5;
  }
  if (mouth) {
    const width = 0.062 * (1 - face.round * 0.45) + face.smile * 0.008;
    const height = Math.max(0.002, face.open * (0.05 + face.round * 0.012));
    mouth.scale.set(width, height, 0.05);
    mouth.position.y = MOUTH_Y - 0.012 - face.open * 0.018;
    mouth.visible = face.open > 0.08;
  }
}

/* ── Mora ───────────────────────────────────────────────────────────────────────── */

const FRINGE = [-0.66, -0.33, 0, 0.33, 0.66];
/** Mechones de lana a los costados de la cara (lado derecho de la pantalla; se espejan). */
const SIDE_LOCKS: readonly (readonly [number, number, number])[] = [
  [0.305, 0.02, 0.15],
  [0.335, 0.0, 0.08],
  [0.35, 0.01, 0.0],
];

export function RagdollHead({ character, textures }: { character: Character; textures: Textures }) {
  const { palette } = character;
  const materials = useMemo(() => {
    const yarn = repeated(textures.yarn, 3, 1);
    const knot = repeated(textures.yarn, 3, 2);
    const hair = {
      color: palette.top,
      roughness: 0.95,
      sheen: 0.8,
      sheenRoughness: 0.5,
      sheenColor: new Color(palette.top).offsetHSL(0, 0.1, 0.25),
      normalScale: new Vector2(0.9, 0.9),
    };
    return {
      skin: new MeshPhysicalMaterial({
        color: palette.face,
        roughness: 0.78,
        sheen: 0.4,
        sheenRoughness: 0.5,
        sheenColor: new Color("#fff3ea"),
      }),
      hair: new MeshPhysicalMaterial({ ...hair, normalMap: yarn }),
      bun: new MeshPhysicalMaterial({ ...hair, normalMap: knot }),
    };
  }, [palette, textures]);
  useEffect(
    () => () => {
      for (const material of Object.values(materials)) {
        material.normalMap?.dispose();
        material.dispose();
      }
    },
    [materials],
  );
  const hairline = (angle: number) => {
    const y = 0.25 - Math.abs(angle) * 0.07;
    const radius = Math.sqrt(0.37 ** 2 - y * y);
    return [Math.sin(angle) * radius, y, Math.cos(angle) * radius * 0.95] as const;
  };
  return (
    <>
      <mesh scale={[1, 0.97, 0.94]} material={materials.skin}>
        <sphereGeometry args={[BODY.headRadius, 48, 32]} />
      </mesh>
      <mesh rotation-x={-0.5} scale={[1, 0.97, 0.96]} material={materials.hair}>
        <sphereGeometry args={[BODY.headRadius * 1.045, 48, 24, 0, Math.PI * 2, 0, 1.38]} />
      </mesh>
      {FRINGE.map((angle) => (
        <mesh
          key={angle}
          position={hairline(angle)}
          rotation={[0.35, angle, Math.PI]}
          material={materials.hair}
        >
          <torusGeometry args={[0.05, 0.026, 10, 16, Math.PI]} />
        </mesh>
      ))}
      {[-1, 1].map((side) =>
        SIDE_LOCKS.map(([x, y, z], index) => (
          <mesh
            key={`${side}-${index}`}
            position={[side * x, y, z]}
            rotation={[0.1 * index, side * (0.9 + index * 0.25), side * 0.12]}
            material={materials.hair}
          >
            <capsuleGeometry args={[0.032, 0.17, 6, 14]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.34, 0.2, -0.06]} material={materials.bun}>
            <sphereGeometry args={[0.15, 28, 20]} />
          </mesh>
          <group position={[side * 0.25, 0.15, -0.045]} rotation-z={side * 0.54}>
            <mesh rotation-y={(side * Math.PI) / 2}>
              <torusGeometry args={[0.085, 0.024, 10, 24]} />
              <meshPhysicalMaterial color={palette.bodyAccent} roughness={0.5} clearcoat={0.4} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[0, -0.05, RAGDOLL_SURFACE(0, -0.05) - 0.004]} scale={[0.026, 0.02, 0.016]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial
          color={new Color(palette.face).lerp(new Color(palette.cheek), 0.35)}
          roughness={0.7}
        />
      </mesh>
      {[0, 1, 2].map((stitch) => {
        const x = -0.2 - stitch * 0.03;
        const y = -0.16 + stitch * 0.028;
        return (
          <mesh
            key={stitch}
            position={[x, y, RAGDOLL_SURFACE(x, y) + 0.001]}
            rotation-z={0.9}
            scale={[0.004, 0.016, 0.004]}
          >
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color={palette.ink} transparent opacity={0.55} />
          </mesh>
        );
      })}
    </>
  );
}

const DRESS_PROFILE: readonly (readonly [number, number])[] = [
  [0.0001, 1.13],
  [0.1, 1.125],
  [0.19, 1.1],
  [0.255, 1.05],
  [0.288, 0.98],
  [0.3, 0.88],
  [0.29, 0.75],
  [0.28, 0.62],
  [0.295, 0.5],
  [0.35, 0.32],
  [0.43, 0.12],
  [0.46, 0],
  [0.0001, 0],
];

export function RagdollBody({ character, textures }: { character: Character; textures: Textures }) {
  const { palette } = character;
  const profile = useMemo(() => DRESS_PROFILE.map(([r, y]) => new Vector2(r, y)), []);
  const fabric = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: palette.body,
        roughness: 0.9,
        sheen: 0.7,
        sheenRoughness: 0.6,
        sheenColor: new Color(palette.body).offsetHSL(0, 0, 0.18),
        normalMap: repeated(textures.weave, 6, 4),
        normalScale: new Vector2(0.22, 0.22),
      }),
    [palette, textures],
  );
  useEffect(
    () => () => {
      fabric.normalMap?.dispose();
      fabric.dispose();
    },
    [fabric],
  );
  const scarf = <meshPhysicalMaterial color={palette.detail} roughness={0.75} sheen={0.5} />;
  const front = (x: number, y: number, radius: number) =>
    0.74 * Math.sqrt(Math.max(0, radius * radius - x * x));
  return (
    <>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.16, 16]} />
        <meshPhysicalMaterial color={palette.face} roughness={0.82} />
      </mesh>
      <mesh scale={[1, 1, 0.74]} material={fabric}>
        <latheGeometry args={[profile, 40]} />
      </mesh>
      <mesh position={[0, 1.085, 0.005]} rotation-x={Math.PI / 2 - 0.12} scale={[1, 0.8, 1]}>
        <torusGeometry args={[0.105, 0.032, 10, 28]} />
        {scarf}
      </mesh>
      <mesh position={[0, 0.98, 0.2]} rotation={[0.32, 0, Math.PI]} scale={[1, 1, 0.3]}>
        <coneGeometry args={[0.14, 0.2, 3, 1]} />
        {scarf}
      </mesh>
      <mesh position={[0, 1.065, 0.2]} scale={[1.2, 1, 0.8]}>
        <sphereGeometry args={[0.034, 14, 10]} />
        {scarf}
      </mesh>
      {[0.82, 0.68].map((y) => (
        <mesh key={y} position={[-0.075, y, front(0.075, y, 0.296) + 0.004]} scale={[1, 1, 0.45]}>
          <sphereGeometry args={[0.022, 14, 10]} />
          <meshPhysicalMaterial color={palette.detail} roughness={0.35} clearcoat={0.6} />
        </mesh>
      ))}
      <mesh
        position={[0.14, 0.62, front(0.14, 0.62, 0.283) + 0.004]}
        rotation={[-0.04, 0.42, 0.12]}
      >
        <boxGeometry args={[0.15, 0.15, 0.012]} />
        <meshPhysicalMaterial map={textures.patch} roughness={0.9} sheen={0.5} />
      </mesh>
    </>
  );
}

/* ── Chapita ────────────────────────────────────────────────────────────────────── */

const METAL = { roughness: 0.3, metalness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.25 };

export function RobotHead({ character }: { character: Character }) {
  const { palette } = character;
  const shapes = useMemo(
    () => ({
      screen: slabGeometry(SCREEN.half, [0.3, 0.34, 0.45]),
      bezel: slabGeometry([0.322, 0.226, 0.045], [0.3, 0.34, 0.45]),
    }),
    [],
  );
  useEffect(
    () => () => {
      shapes.screen.dispose();
      shapes.bezel.dispose();
    },
    [shapes],
  );
  const rivets = [-0.2, -0.1, 0, 0.1, 0.2].map((x) => {
    const side = Math.max(0, Math.abs(x) - 0.1);
    const y = 0.235;
    return [x, y, 0.92 * Math.sqrt(Math.max(0, 0.31 ** 2 - y * y - side * side))] as const;
  });
  return (
    <>
      <mesh rotation-z={Math.PI / 2} scale={[1, 1, 0.92]}>
        <capsuleGeometry args={[0.31, 0.2, 14, 36]} />
        <meshPhysicalMaterial color={palette.top} {...METAL} />
      </mesh>
      <mesh position={[0, 0, SCREEN.z - 0.008]} geometry={shapes.bezel}>
        <meshPhysicalMaterial color={palette.ink} roughness={0.35} clearcoat={0.8} />
      </mesh>
      <mesh position={[0, 0, SCREEN.z]} geometry={shapes.screen}>
        <meshPhysicalMaterial
          color={palette.face}
          emissive={palette.face}
          emissiveIntensity={0.25}
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>
      {rivets.map((position) => (
        <mesh key={position[0]} position={position}>
          <sphereGeometry args={[0.016, 10, 8]} />
          <meshPhysicalMaterial color={palette.arm} {...METAL} />
        </mesh>
      ))}
      <mesh position={[0, 0.39, 0]}>
        <cylinderGeometry args={[0.013, 0.016, 0.2, 10]} />
        <meshPhysicalMaterial color={palette.arm} {...METAL} />
      </mesh>
      {[0.3, 0.33].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.032, 0.008, 6, 18]} />
          <meshPhysicalMaterial color={palette.arm} {...METAL} />
        </mesh>
      ))}
      <mesh position={[0, 0.51, 0]}>
        <sphereGeometry args={[0.052, 20, 14]} />
        <meshPhysicalMaterial
          color={palette.detail}
          emissive={palette.detail}
          emissiveIntensity={0.45}
          roughness={0.25}
          clearcoat={1}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.43, 0, 0]} rotation-z={Math.PI / 2}>
          <mesh>
            <cylinderGeometry args={[0.08, 0.08, 0.07, 6]} />
            <meshPhysicalMaterial color={palette.arm} {...METAL} />
          </mesh>
          <mesh position={[0, side * -0.04, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.03, 16]} />
            <meshPhysicalMaterial color={palette.bodyAccent} {...METAL} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export function RobotBody({
  character,
  textures,
  needle,
}: {
  character: Character;
  textures: Textures;
  needle: RefObject<Group | null>;
}) {
  const { palette } = character;
  const front = (x: number, radius: number) => 0.7 * Math.sqrt(Math.max(0, radius ** 2 - x * x));
  const belt = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((angle) => {
    const x = Math.sin(angle) * 0.33;
    return [x, 0.44, front(x, 0.33) + 0.004] as const;
  });
  const chest = [-0.24, -0.12, 0.12, 0.24].map((x) => {
    const y = 0.98;
    const radius = Math.sqrt(Math.max(0, 0.32 ** 2 - (y - 0.85) ** 2));
    return [x, y, front(x, radius) + 0.002] as const;
  });
  return (
    <>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.062, 0.075, 0.16, 18]} />
        <meshPhysicalMaterial color={palette.arm} {...METAL} />
      </mesh>
      {[1.11, 1.16].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.074, 0.012, 8, 24]} />
          <meshPhysicalMaterial color={palette.arm} {...METAL} />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0]} scale={[1, 1, 0.7]}>
        <capsuleGeometry args={[0.32, 0.46, 14, 40]} />
        <meshPhysicalMaterial color={palette.body} {...METAL} />
      </mesh>
      <mesh position={[0, 0.44, 0]} rotation-x={Math.PI / 2} scale={[1, 0.7, 1]}>
        <torusGeometry args={[0.322, 0.022, 10, 48]} />
        <meshPhysicalMaterial color={palette.arm} {...METAL} />
      </mesh>
      {[...belt, ...chest].map((position) => (
        <mesh key={`${position[0]}-${position[1]}`} position={position}>
          <sphereGeometry args={[0.014, 10, 8]} />
          <meshPhysicalMaterial color={palette.face} {...METAL} />
        </mesh>
      ))}
      <group position={[0, 0.74, 0.226]}>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.118, 0.122, 0.03, 32]} />
          <meshPhysicalMaterial color={palette.arm} {...METAL} />
        </mesh>
        <mesh position={[0, 0, 0.0155]}>
          <circleGeometry args={[0.1, 32]} />
          <meshPhysicalMaterial map={textures.dial} roughness={0.3} clearcoat={1} />
        </mesh>
        <group ref={needle} position={[0, 0, 0.02]}>
          <mesh position={[0, 0.034, 0]}>
            <boxGeometry args={[0.012, 0.07, 0.006]} />
            <meshStandardMaterial color={palette.ink} />
          </mesh>
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.014, 0.014, 0.01, 14]} />
            <meshPhysicalMaterial color={palette.detail} {...METAL} />
          </mesh>
        </group>
      </group>
    </>
  );
}
