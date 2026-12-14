"use client";

/**
 * Escena 3D del personaje que seña (trae three.js: se importa solo con `lazy`, desde
 * `sign-avatar.tsx`). Todo es geometría procedural armada acá, en `avatar-kit.ts` (manos,
 * brazos, texturas) y en `avatar-figures.tsx` (cuerpos y caras), sin modelos externos. No hay sombras proyectadas: el volumen sale de una luz principal cálida,
 * un relleno frío, dos contraluces de color y un reflejo de ambiente generado en la escena.
 * Las manos llevan un contorno (casco invertido) y un borde de luz para leerse sobre
 * cualquier fondo, y la palma es más clara que el dorso.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  Matrix4,
  NeutralToneMapping,
  PMREMGenerator,
  Vector3,
  type Group,
  type Mesh,
  type Object3D,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { createPoseFollower, gazeAt, idleMotion, STILL } from "@/lib/signs/animate";
import { BODY } from "@/lib/signs/body";
import { characterById, type Character, type CharacterId } from "@/lib/signs/characters";
import type { Vec3 } from "@/lib/signs/math";
import { solveSkeleton, type LimbRig } from "@/lib/signs/skeleton";
import type { BodyPose } from "@/lib/signs/types";

import {
  Face,
  poseFace,
  RagdollBody,
  RagdollHead,
  RobotBody,
  RobotHead,
  useTextures,
} from "./avatar-figures";
import { ARM, createKit, OUTLINE, type Kit } from "./avatar-kit";
import { VIEW } from "./draw-2d";

export interface Avatar3DProps {
  character: CharacterId;
  sample: RefObject<() => BodyPose>;
  /** Respirar y parpadear (apagado con movimiento reducido). */
  idle: boolean;
  detail: "low" | "high";
  onReady: () => void;
}

const FOV = 24;
const CAMERA_DISTANCE = VIEW.height / 2 / Math.tan((FOV * Math.PI) / 360);

/* ── Ubicar piezas sin crear objetos en cada cuadro ─────────────────────────────── */

const UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, 1);
const from = new Vector3();
const to = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const axisX = new Vector3();
const basis = new Matrix4();

/** Apoya una pieza que crece sobre +y (falange, brazo) entre dos articulaciones. */
function placeBone(mesh: Object3D, a: Vec3, b: Vec3, pad?: Vec3): void {
  from.set(a[0], a[1], a[2]);
  to.set(b[0], b[1], b[2]);
  axisY.subVectors(to, from);
  const size = axisY.length();
  mesh.position.copy(from);
  if (size < 1e-6) return;
  axisY.divideScalar(size);
  if (!pad) {
    mesh.quaternion.setFromUnitVectors(UP, axisY);
    return;
  }
  // La yema hacia +z local (ahí no va la uña): base ortonormal con el hueso como eje y.
  axisZ.set(pad[0], pad[1], pad[2]);
  axisZ.addScaledVector(axisY, -axisZ.dot(axisY)).normalize();
  axisX.crossVectors(axisY, axisZ);
  basis.makeBasis(axisX, axisY, axisZ);
  mesh.quaternion.setFromRotationMatrix(basis);
}

/** Un aro (toro sobre el plano xy) alrededor del tramo `a → b`, a la altura `t`. */
function placeRing(mesh: Object3D, a: Vec3, b: Vec3, t: number): void {
  from.set(a[0], a[1], a[2]);
  to.set(b[0], b[1], b[2]);
  axisY.subVectors(to, from);
  mesh.position.copy(from).addScaledVector(axisY, t);
  if (axisY.lengthSq() > 1e-10) mesh.quaternion.setFromUnitVectors(FORWARD, axisY.normalize());
}

function placeBall(mesh: Object3D, at: Vec3, radius: number): void {
  mesh.position.set(at[0], at[1], at[2]);
  mesh.scale.setScalar(radius);
}

function placePalm(mesh: Object3D, limb: LimbRig, mirror: number): void {
  const { hand } = limb;
  const [qx, qy, qz, qw] = hand.rotation;
  mesh.position.set(hand.palmCenter[0], hand.palmCenter[1], hand.palmCenter[2]);
  mesh.quaternion.set(qx, qy, qz, qw);
  mesh.scale.set(mirror, 1, 1);
}

/** Índices de las piezas dentro del grupo de cada brazo (ver `Limb`). */
const PART = { upper: 0, fore: 1, shoulder: 2, elbow: 3, wrist: 4, cuff: 5, palm: 6, finger: 7 };
const OUTLINE_PART = { fore: 0, wrist: 1, palm: 2, finger: 3 };

interface LimbStyle {
  readonly shoulder: number;
  readonly elbow: number;
  readonly wrist: number;
  /** El aro va en el brazo (`upper`, puño de la manga) o en el antebrazo (`fore`). */
  readonly cuff: "upper" | "fore";
}

const LIMB_STYLE: Readonly<Record<Character["kind"], LimbStyle>> = {
  ragdoll: { shoulder: 0.084, elbow: ARM.upper[1], wrist: 0.04, cuff: "upper" },
  robot: { shoulder: 0.074, elbow: 0.064, wrist: 0.05, cuff: "fore" },
};

function poseLimb(group: Group, outline: Group, limb: LimbRig, mirror: number, style: LimbStyle) {
  const parts = group.children;
  const lines = outline.children;
  const { arm, hand } = limb;
  placeBone(parts[PART.upper]!, arm.shoulder, arm.elbow);
  placeBone(parts[PART.fore]!, arm.elbow, arm.wrist);
  placeBone(lines[OUTLINE_PART.fore]!, arm.elbow, arm.wrist);
  placeBall(parts[PART.shoulder]!, arm.shoulder, style.shoulder);
  placeBall(parts[PART.elbow]!, arm.elbow, style.elbow);
  placeBall(parts[PART.wrist]!, arm.wrist, style.wrist);
  placeBall(lines[OUTLINE_PART.wrist]!, arm.wrist, style.wrist + OUTLINE);
  if (style.cuff === "upper") placeRing(parts[PART.cuff]!, arm.shoulder, arm.elbow, 0.86);
  else placeRing(parts[PART.cuff]!, arm.elbow, arm.wrist, 0.9);
  placePalm(parts[PART.palm]!, limb, mirror);
  placePalm(lines[OUTLINE_PART.palm]!, limb, mirror);
  hand.fingers.forEach((chain, finger) => {
    const pads = hand.pads[finger]!;
    for (let joint = 0; joint < 3; joint += 1) {
      const index = finger * 3 + joint;
      const a = chain[joint]!;
      const b = chain[joint + 1]!;
      placeBone(parts[PART.finger + index]!, a, b, pads[joint]);
      placeBone(lines[OUTLINE_PART.finger + index]!, a, b);
    }
  });
}

const FINGER_SLOTS = Array.from({ length: 15 }, (_, index) => index);

/** Brazo con su mano. El orden de los hijos es el de `PART`. */
function Limb({ kit, robot }: { kit: Kit; robot: boolean }) {
  return (
    <group>
      <mesh geometry={kit.upperArm} material={kit.sleeve} />
      <mesh geometry={kit.forearm} material={kit.forearmSkin} />
      <mesh geometry={kit.ball} material={kit.sleeve} />
      <mesh geometry={kit.ball} material={robot ? kit.joint : kit.sleeve} />
      <mesh geometry={kit.ball} material={robot ? kit.joint : kit.forearmSkin} />
      <mesh material={robot ? kit.joint : kit.cuff}>
        <torusGeometry args={robot ? [0.052, 0.014, 8, 20] : [0.058, 0.016, 8, 20]} />
      </mesh>
      <mesh geometry={kit.palm} material={kit.hand} />
      {FINGER_SLOTS.map((index) => (
        <mesh key={index} geometry={kit.phalanges[index]} material={kit.hand} />
      ))}
    </group>
  );
}

/** Contorno del antebrazo y la mano. El orden de los hijos es el de `OUTLINE_PART`. */
function LimbOutline({ kit }: { kit: Kit }) {
  return (
    <group>
      <mesh geometry={kit.forearmOutline} material={kit.outline} />
      <mesh geometry={kit.ball} material={kit.outline} />
      <mesh geometry={kit.palmOutline} material={kit.outline} />
      {FINGER_SLOTS.map((index) => (
        <mesh key={index} geometry={kit.phalangesOutline[index]} material={kit.outline} />
      ))}
    </group>
  );
}

function useKit(character: Character, detail: "low" | "high"): Kit {
  const kit = useMemo(() => createKit(character, detail), [character, detail]);
  useEffect(() => () => kit.dispose(), [kit]);
  return kit;
}

/* ── Escena ─────────────────────────────────────────────────────────────────────── */

function Figure({
  character,
  sample,
  idle,
  detail,
}: Omit<Avatar3DProps, "onReady" | "character"> & { character: Character }) {
  const kit = useKit(character, detail);
  const textures = useTextures(character);
  const follower = useMemo(() => createPoseFollower(), []);
  const root = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const needle = useRef<Group>(null);
  const limbs = useRef<Group>(null);
  const outlines = useRef<Group>(null);
  const eyesRef = useRef<Group>(null);
  const browLeftRef = useRef<Mesh>(null);
  const browRightRef = useRef<Mesh>(null);
  const smileRef = useRef<Mesh>(null);
  const mouthRef = useRef<Group>(null);
  const robot = character.kind === "robot";
  const style = LIMB_STYLE[character.kind];

  useFrame((state, delta) => {
    const current = follower.step(sample.current(), delta);
    const motion = idle ? idleMotion(state.clock.elapsedTime) : STILL;
    const gaze = gazeAt(current);
    const skeleton = solveSkeleton(current);
    if (root.current) root.current.position.y = motion.bob;
    if (torso.current) {
      torso.current.scale.set(1 + motion.breath * 0.006, 1, 1 + motion.breath * 0.012);
    }
    if (needle.current) needle.current.rotation.z = -0.5 + motion.breath * 0.12;
    if (head.current) {
      head.current.rotation.set(
        current.face.nod * 0.32 + gaze.pitch * 0.22 + motion.breath * 0.01,
        current.face.shake * 0.42 + gaze.yaw * 0.3,
        current.face.tilt * 0.3 - motion.sway,
      );
    }
    poseFace(
      {
        eyes: eyesRef.current,
        brows: [browLeftRef.current, browRightRef.current],
        smile: smileRef.current,
        mouth: mouthRef.current,
      },
      current.face,
      motion,
      gaze,
    );
    const arms = limbs.current?.children as Group[] | undefined;
    const lines = outlines.current?.children as Group[] | undefined;
    if (arms && lines) {
      poseLimb(arms[0]!, lines[0]!, skeleton.right, 1, style);
      poseLimb(arms[1]!, lines[1]!, skeleton.left, -1, style);
    }
  });

  const [nx, ny, nz] = BODY.neck;
  const [hx, hy, hz] = BODY.headCenter;
  return (
    <group ref={root}>
      <group ref={torso}>
        {robot ? (
          <RobotBody character={character} textures={textures} needle={needle} />
        ) : (
          <RagdollBody character={character} textures={textures} />
        )}
      </group>
      <group ref={head} position={[nx, ny, nz]}>
        <group position={[hx - nx, hy - ny, hz - nz]}>
          {robot ? (
            <RobotHead character={character} />
          ) : (
            <RagdollHead character={character} textures={textures} />
          )}
          <Face
            character={character}
            eyesRef={eyesRef}
            browLeftRef={browLeftRef}
            browRightRef={browRightRef}
            smileRef={smileRef}
            mouthRef={mouthRef}
          />
        </group>
      </group>
      <group ref={limbs}>
        <Limb kit={kit} robot={robot} />
        <Limb kit={kit} robot={robot} />
      </group>
      <group ref={outlines}>
        <LimbOutline kit={kit} />
        <LimbOutline kit={kit} />
      </group>
      <mesh position={[0, VIEW.centerY + 0.05, -1.6]}>
        <planeGeometry args={[3.4, 3.4]} />
        <meshBasicMaterial map={textures.backdrop} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Reflejo de ambiente generado en la escena (sin archivos): da brillo al metal y la tela. */
function Ambient() {
  const get = useThree((state) => state.get);
  useEffect(() => {
    const { gl, scene } = get();
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.36;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [get]);
  return null;
}

function Ready({ onReady }: { onReady: () => void }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
    onReady();
  }, [invalidate, onReady]);
  return null;
}

export default function Avatar3D({ character, sample, idle, detail, onReady }: Avatar3DProps) {
  const definition = characterById(character);
  return (
    <Canvas
      aria-hidden
      data-scene-ready=""
      dpr={detail === "high" ? [1, 2] : 1}
      camera={{ fov: FOV, position: [0, VIEW.centerY, CAMERA_DISTANCE], near: 0.5, far: 12 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "default",
        toneMapping: NeutralToneMapping,
      }}
      onCreated={({ camera }) => camera.lookAt(0, VIEW.centerY, 0)}
    >
      <Ambient />
      <hemisphereLight args={["#fff4e6", "#3b3354", 0.7]} />
      <directionalLight position={[-2.2, 3.4, 2.8]} intensity={2.3} color="#fff0dc" />
      <directionalLight position={[2.6, 0.9, 2.4]} intensity={0.55} color="#c4d6ff" />
      <directionalLight position={[-2.4, 2.2, -2.6]} intensity={2.6} color="#9a7bff" />
      <directionalLight position={[2.6, 1.4, -2.2]} intensity={2} color="#3ff2d0" />
      <Figure character={definition} sample={sample} idle={idle} detail={detail} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
