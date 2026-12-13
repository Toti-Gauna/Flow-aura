"use client";

/**
 * Escena 3D del personaje que seña (trae three.js: se importa solo con `lazy`, desde
 * `sign-avatar.tsx`). Todo es geometría primitiva armada acá, sin modelos externos. No hay
 * sombras proyectadas: el volumen sale de la luz de relleno y de un contraluz de color, y
 * las manos y los brazos llevan un contorno (casco invertido) para leerse sobre cualquier
 * video.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  BackSide,
  CylinderGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type Group,
  type Mesh,
  type Object3D,
} from "three";

import { idleMotion, smoothPose, STILL } from "@/lib/signs/animate";
import { BODY, HAND } from "@/lib/signs/body";
import { characterById, type Character, type CharacterId } from "@/lib/signs/characters";
import type { Vec3 } from "@/lib/signs/math";
import { solveSkeleton, type LimbRig } from "@/lib/signs/skeleton";
import type { BodyPose, FacePose } from "@/lib/signs/types";

import { VIEW } from "./draw-2d";

export interface Avatar3DProps {
  character: CharacterId;
  sample: RefObject<() => BodyPose>;
  /** Respirar y parpadear (apagado con movimiento reducido). */
  idle: boolean;
  detail: "low" | "high";
  onReady: () => void;
}

const FOV = 30;
const CAMERA_DISTANCE = VIEW.height / 2 / Math.tan((FOV * Math.PI) / 360);
const OUTLINE = 0.009;
const UPPER_ARM_RADIUS = 0.062;
const FOREARM_RADIUS = 0.052;

const UP = new Vector3(0, 1, 0);
const from = new Vector3();
const to = new Vector3();
const direction = new Vector3();

/** Ubica un cilindro unitario entre dos puntos. */
function placeTube(mesh: Object3D, a: Vec3, b: Vec3, radius: number): void {
  from.set(a[0], a[1], a[2]);
  to.set(b[0], b[1], b[2]);
  direction.subVectors(to, from);
  const size = direction.length();
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  if (size > 1e-6) mesh.quaternion.setFromUnitVectors(UP, direction.divideScalar(size));
  mesh.scale.set(radius, Math.max(size, 1e-4), radius);
}

function placeBall(mesh: Object3D, at: Vec3, radius: number): void {
  mesh.position.set(at[0], at[1], at[2]);
  mesh.scale.setScalar(radius);
}

/** Tubos de un brazo con su mano: brazo, antebrazo y tres falanges por dedo. */
const TUBES = 2 + 5 * 3;
/** Esferas: hombro, codo, muñeca y cuatro puntos por dedo. */
const BALLS = 3 + 5 * 4;

/** Mueve las mallas de un brazo (`grow` engorda todo: es el contorno). */
function poseLimb(group: Group, limb: LimbRig, grow: number): void {
  const [tubes, balls, palm, pad] = group.children as [Group, Group, Mesh, Mesh | undefined];
  const { arm, hand } = limb;
  placeTube(tubes.children[0]!, arm.shoulder, arm.elbow, UPPER_ARM_RADIUS + grow);
  placeTube(tubes.children[1]!, arm.elbow, arm.wrist, FOREARM_RADIUS + grow);
  placeBall(balls.children[0]!, arm.shoulder, UPPER_ARM_RADIUS * 1.12 + grow);
  placeBall(balls.children[1]!, arm.elbow, UPPER_ARM_RADIUS + grow);
  placeBall(balls.children[2]!, arm.wrist, FOREARM_RADIUS * 1.1 + grow);
  hand.fingers.forEach((chain, finger) => {
    const radius = (finger === 0 ? HAND.thumbRadius : HAND.fingerRadius) + grow;
    for (let joint = 0; joint < 3; joint += 1) {
      placeTube(tubes.children[2 + finger * 3 + joint]!, chain[joint]!, chain[joint + 1]!, radius);
    }
    for (let point = 0; point < 4; point += 1) {
      placeBall(balls.children[3 + finger * 4 + point]!, chain[point]!, radius);
    }
  });
  const [qx, qy, qz, qw] = hand.rotation;
  palm.position.set(hand.palmCenter[0], hand.palmCenter[1], hand.palmCenter[2]);
  palm.quaternion.set(qx, qy, qz, qw);
  palm.scale.set(
    HAND.palmWidth / 2 + grow,
    HAND.palmLength * 0.58 + grow,
    HAND.palmThickness / 2 + grow,
  );
  if (pad) {
    const n = hand.palmNormal;
    const lift = HAND.palmThickness * 0.36;
    pad.position.set(
      hand.palmCenter[0] + n[0] * lift,
      hand.palmCenter[1] + n[1] * lift,
      hand.palmCenter[2] + n[2] * lift,
    );
    pad.quaternion.set(qx, qy, qz, qw);
    pad.scale.set(HAND.palmWidth * 0.4, HAND.palmLength * 0.46, HAND.palmThickness * 0.22);
  }
}

interface Kit {
  tube: CylinderGeometry;
  ball: SphereGeometry;
  hand: MeshStandardMaterial;
  palm: MeshStandardMaterial;
  arm: MeshStandardMaterial;
  forearm: MeshStandardMaterial;
  joint: MeshStandardMaterial;
  outline: MeshBasicMaterial;
}

function useKit(character: Character, detail: "low" | "high"): Kit {
  const kit = useMemo<Kit>(() => {
    const robot = character.kind === "robot";
    const surface = robot ? { roughness: 0.38, metalness: 0.25 } : { roughness: 0.9 };
    const { palette } = character;
    const segments = detail === "high" ? 16 : 10;
    return {
      tube: new CylinderGeometry(1, 1, 1, segments, 1, true),
      ball: new SphereGeometry(1, segments, Math.round(segments * 0.75)),
      hand: new MeshStandardMaterial({ color: palette.hand, roughness: 0.75 }),
      palm: new MeshStandardMaterial({ color: palette.palm, roughness: 0.8 }),
      arm: new MeshStandardMaterial({ color: palette.arm, ...surface }),
      forearm: new MeshStandardMaterial({ color: robot ? palette.arm : palette.hand, ...surface }),
      joint: new MeshStandardMaterial({ color: robot ? palette.detail : palette.arm, ...surface }),
      outline: new MeshBasicMaterial({ color: palette.outline, side: BackSide }),
    };
  }, [character, detail]);
  useEffect(
    () => () => {
      for (const resource of Object.values(kit)) resource.dispose();
    },
    [kit],
  );
  return kit;
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/** Mallas de un brazo y su mano; `outline` las pinta como contorno. */
function LimbMeshes({ kit, outline }: { kit: Kit; outline: boolean }) {
  const material = (index: number) => {
    if (outline) return kit.outline;
    if (index === 0) return kit.arm;
    return index === 1 ? kit.forearm : kit.hand;
  };
  const ballMaterial = (index: number) => {
    if (outline) return kit.outline;
    if (index === 0) return kit.arm;
    return index < 3 ? kit.joint : kit.hand;
  };
  return (
    <>
      <group>
        {range(TUBES).map((index) => (
          <mesh key={index} geometry={kit.tube} material={material(index)} />
        ))}
      </group>
      <group>
        {range(BALLS).map((index) => (
          <mesh key={index} geometry={kit.ball} material={ballMaterial(index)} />
        ))}
      </group>
      <mesh geometry={kit.ball} material={outline ? kit.outline : kit.hand} />
      {!outline && <mesh geometry={kit.ball} material={kit.palm} />}
    </>
  );
}

function Ready({ onReady }: { onReady: () => void }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
    onReady();
  }, [invalidate, onReady]);
  return null;
}

const FACE_Z = BODY.headRadius * 0.93;

/** Cara: ojos, cejas, mejillas y boca. Los refs los mueve `poseFace` en cada cuadro. */
function Face({ character, faceRef }: { character: Character; faceRef: RefObject<Group | null> }) {
  const { palette } = character;
  const z = character.kind === "robot" ? FACE_Z + 0.03 : FACE_Z;
  return (
    <group ref={faceRef} position={[0, 0, z]}>
      {[-1, 1].map((side) => (
        <mesh key={`eye${side}`} position={[side * 0.13, 0.03, 0]} scale={[0.042, 0.055, 0.022]}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial color={palette.ink} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={`brow${side}`}
          position={[side * 0.13, 0.12, 0.004]}
          scale={[0.066, 0.014, 0.012]}
        >
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color={palette.ink} />
        </mesh>
      ))}
      <mesh position={[0, -0.15, -0.006]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.085, 0.013, 8, 20, Math.PI]} />
        <meshBasicMaterial color={palette.ink} />
      </mesh>
      <mesh position={[0, -0.16, -0.012]} scale={[0.07, 0.001, 0.014]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial color={palette.ink} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={`cheek${side}`}
          position={[side * 0.2, -0.07, character.kind === "robot" ? -0.012 : -0.04]}
          scale={[0.052, 0.036, 0.012]}
        >
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color={palette.cheek} transparent opacity={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function poseFace(group: Group, face: FacePose, blink: number): void {
  const [eyeL, eyeR, browL, browR, smile, mouth] = group.children as Mesh[];
  const open = (1 - blink) * (1 - Math.max(0, face.smile - 0.6) * 0.5);
  for (const eye of [eyeL!, eyeR!]) eye.scale.y = Math.max(0.006, 0.055 * open);
  const lift = face.brows * 0.045;
  const furrow = Math.max(0, -face.brows);
  [browL!, browR!].forEach((brow, index) => {
    const side = index === 0 ? -1 : 1;
    brow.position.y = 0.12 + lift;
    brow.position.x = side * (0.13 - furrow * 0.015);
    // Ceño: el extremo de adentro baja. Tristeza: el de afuera baja.
    brow.rotation.z = side * (furrow * 0.38 - face.browTilt * 0.42);
  });
  const width = 1 - face.round * 0.5;
  // El arco se aplana a cero y se invierte para la boca hacia abajo.
  const curve = Math.abs(face.smile) < 0.08 ? 0.08 * Math.sign(face.smile || 1) : face.smile;
  smile!.scale.set(width, curve * (1 - face.open * 0.6), 1);
  smile!.position.y = -0.15 + curve * 0.03;
  mouth!.scale.set(0.07 * width, Math.max(0.001, face.open * 0.06), 0.014);
  mouth!.position.y = -0.16 - face.open * 0.02;
  mouth!.visible = face.open > 0.08;
}

/** Mora: muñeca de trapo. */
function RagdollHead({ character }: { character: Character }) {
  const { palette } = character;
  return (
    <>
      <mesh scale={[1, 0.97, 0.94]}>
        <sphereGeometry args={[BODY.headRadius, 32, 24]} />
        <meshStandardMaterial color={palette.face} roughness={0.95} />
      </mesh>
      <mesh rotation={[-0.5, 0, 0]} scale={[1, 0.97, 0.96]}>
        <sphereGeometry args={[BODY.headRadius * 1.045, 32, 16, 0, Math.PI * 2, 0, 1.36]} />
        <meshStandardMaterial color={palette.top} roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.36, 0.2, -0.03]}>
          <mesh>
            <sphereGeometry args={[0.135, 20, 16]} />
            <meshStandardMaterial color={palette.top} roughness={1} />
          </mesh>
          <mesh position={[side * -0.07, -0.07, 0.07]} scale={[1, 0.6, 0.6]}>
            <sphereGeometry args={[0.045, 12, 8]} />
            <meshStandardMaterial color={palette.bodyAccent} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function RagdollBody({ character }: { character: Character }) {
  const { palette } = character;
  return (
    <>
      <mesh position={[0, 0.58, 0]} scale={[1, 1, 0.7]}>
        <cylinderGeometry args={[0.24, 0.46, 0.96, 28]} />
        <meshStandardMaterial color={palette.body} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.06, 0]} scale={[1, 0.5, 0.7]}>
        <sphereGeometry args={[0.24, 24, 12]} />
        <meshStandardMaterial color={palette.body} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.04, 0.13]} rotation={[0.25, 0, Math.PI]} scale={[1, 1, 0.4]}>
        <coneGeometry args={[0.19, 0.24, 3]} />
        <meshStandardMaterial color={palette.detail} roughness={0.9} />
      </mesh>
      <mesh position={[0.15, 0.6, 0.262]} rotation={[-0.08, 0.12, 0.14]}>
        <boxGeometry args={[0.15, 0.15, 0.02]} />
        <meshStandardMaterial color={palette.bodyAccent} roughness={0.9} />
      </mesh>
      {[0.82, 0.66].map((y) => (
        <mesh key={y} position={[-0.07, y, 0.19 + (0.82 - y) * 0.26]} scale={[1, 1, 0.4]}>
          <sphereGeometry args={[0.026, 12, 8]} />
          <meshStandardMaterial color={palette.detail} roughness={0.6} />
        </mesh>
      ))}
    </>
  );
}

/** Chapita: robot de hojalata. */
function RobotHead({ character }: { character: Character }) {
  const { palette } = character;
  const paint = { roughness: 0.35, metalness: 0.25 } as const;
  return (
    <>
      <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.92]}>
        <capsuleGeometry args={[0.31, 0.2, 12, 28]} />
        <meshStandardMaterial color={palette.top} {...paint} />
      </mesh>
      <mesh position={[0, -0.01, 0.2]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]}>
        <capsuleGeometry args={[0.235, 0.24, 12, 28]} />
        <meshStandardMaterial color={palette.face} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.39, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.2, 8]} />
        <meshStandardMaterial color={palette.arm} {...paint} />
      </mesh>
      <mesh position={[0, 0.51, 0]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshStandardMaterial color={palette.detail} roughness={0.4} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.075, 0.07, 6]} />
          <meshStandardMaterial color={palette.arm} {...paint} />
        </mesh>
      ))}
    </>
  );
}

function RobotBody({ character }: { character: Character }) {
  const { palette } = character;
  const paint = { roughness: 0.35, metalness: 0.25 } as const;
  return (
    <>
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.16, 16]} />
        <meshStandardMaterial color={palette.arm} {...paint} />
      </mesh>
      <mesh position={[0, 0.56, 0]} scale={[1, 1, 0.78]}>
        <capsuleGeometry args={[0.35, 0.5, 12, 32]} />
        <meshStandardMaterial color={palette.body} {...paint} />
      </mesh>
      <mesh position={[0, 0.72, 0.262]} rotation={[Math.PI / 2 - 0.06, 0, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.03, 28]} />
        <meshStandardMaterial color={palette.bodyAccent} roughness={0.4} />
      </mesh>
      <mesh position={[0.03, 0.755, 0.282]} rotation={[0, 0, -0.7]}>
        <boxGeometry args={[0.016, 0.1, 0.01]} />
        <meshBasicMaterial color={palette.ink} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.25, 0.94, 0.17]}>
          <sphereGeometry args={[0.02, 10, 8]} />
          <meshStandardMaterial color={palette.face} roughness={0.4} />
        </mesh>
      ))}
    </>
  );
}

function Figure({
  character,
  sample,
  idle,
  detail,
}: Omit<Avatar3DProps, "onReady" | "character"> & {
  character: Character;
}) {
  const kit = useKit(character, detail);
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const face = useRef<Group>(null);
  const limbs = useRef<Group>(null);
  const pose = useRef<BodyPose | null>(null);

  useFrame((state, delta) => {
    const target = sample.current();
    const current = pose.current ? smoothPose(pose.current, target, delta) : target;
    pose.current = current;
    const motion = idle ? idleMotion(state.clock.elapsedTime) : STILL;
    const skeleton = solveSkeleton(current);
    if (root.current) root.current.position.y = motion.bob;
    if (head.current) {
      head.current.rotation.set(
        current.face.nod * 0.32,
        current.face.shake * 0.42,
        current.face.tilt * 0.3 - motion.sway,
      );
    }
    if (face.current) poseFace(face.current, current.face, motion.blink);
    const groups = limbs.current?.children as Group[] | undefined;
    if (groups) {
      poseLimb(groups[0]!, skeleton.right, 0);
      poseLimb(groups[1]!, skeleton.right, OUTLINE);
      poseLimb(groups[2]!, skeleton.left, 0);
      poseLimb(groups[3]!, skeleton.left, OUTLINE);
    }
  });

  const robot = character.kind === "robot";
  const [nx, ny, nz] = BODY.neck;
  const [hx, hy, hz] = BODY.headCenter;
  return (
    <group ref={root}>
      {robot ? <RobotBody character={character} /> : <RagdollBody character={character} />}
      <group ref={head} position={[nx, ny, nz]}>
        <group position={[hx - nx, hy - ny, hz - nz]}>
          {robot ? <RobotHead character={character} /> : <RagdollHead character={character} />}
          <Face character={character} faceRef={face} />
        </group>
      </group>
      <group ref={limbs}>
        <group>
          <LimbMeshes kit={kit} outline={false} />
        </group>
        <group>
          <LimbMeshes kit={kit} outline />
        </group>
        <group>
          <LimbMeshes kit={kit} outline={false} />
        </group>
        <group>
          <LimbMeshes kit={kit} outline />
        </group>
      </group>
    </group>
  );
}

export default function Avatar3D({ character, sample, idle, detail, onReady }: Avatar3DProps) {
  const definition = characterById(character);
  return (
    <Canvas
      aria-hidden
      flat
      data-scene-ready=""
      dpr={detail === "high" ? [1, 2] : 1}
      camera={{ fov: FOV, position: [0, VIEW.centerY, CAMERA_DISTANCE], near: 0.1, far: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: "default" }}
      onCreated={({ camera }) => camera.lookAt(0, VIEW.centerY, 0)}
    >
      <hemisphereLight args={["#ffffff", "#6a5a86", 1.5]} />
      <directionalLight position={[1.4, 2.6, 3.2]} intensity={1.5} />
      <directionalLight position={[-2.2, 1.8, -2.4]} intensity={2.4} color="#7b5cff" />
      <directionalLight position={[2.4, 0.6, -2]} intensity={1.6} color="#00ddb3" />
      <Figure character={definition} sample={sample} idle={idle} detail={detail} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
