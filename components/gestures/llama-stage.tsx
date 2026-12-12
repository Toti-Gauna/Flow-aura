"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  MathUtils,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Group,
  type Mesh,
} from "three";

import {
  HAND_CONNECTIONS,
  palmCenter,
  type CalibrationStep,
  type HandLandmarks,
  type Pose,
} from "@/lib/gestures";

import type { FaceFrame } from "./face-tracker";
import { onHandFrame } from "./hand-bus";
import type { HandFrame } from "./hand-camera";

/**
 * El escenario 3D del tutorial de gestos: quien usa la app aparece como una llama (su cabeza
 * copia la de la persona: gira, asiente, abre la boca y parpadea con ella) y sus manos, como
 * dos manos de luz en 3D armadas con los puntos que ve el modelo. La llama acompaña cada
 * paso: salta al completar uno, se corre cuando se desliza, agacha el cuello cuando se
 * inclina la mano y se sienta mientras se sostiene el puño.
 *
 * Es un personaje propio, hecho con formas simples (sin modelos ni texturas que bajar).
 * Export default: se carga con `lazy`, como el resto de las escenas (docs/THREE.md).
 */

export type StageStep = CalibrationStep | "done" | "game";

export interface LlamaStageProps {
  step: StageStep;
  /** Avance del paso (los que se sostienen), de 0 a 1. */
  progress: number;
  /** Se acaba de completar un paso (o se atrapó un aura en el juego). */
  celebrating: boolean;
  /** Inclinación de la mano en grados (pasos de inclinar; positivo = abajo). */
  tilt: number;
  /** La última medición de la cara (la escribe la vista de sensor). */
  face: RefObject<FaceFrame | null>;
  /** Pose de la mano principal (las puntas brillan con la pinza). */
  pose: Pose;
  paused?: boolean;
  onReady?: () => void;
}

const WOOL = "#f4ead8";
const WOOL_SHADE = "#e3d3b8";
const FACE = "#fbf5ea";
const DARK = "#2b2230";
const TEAL = "#00ddb3";
const CYAN = "#22d3ee";
const VIOLET = "#7b5cff";

const sphere = new SphereGeometry(1, 20, 16);
const puff = new IcosahedronGeometry(1, 1);
const leg = new CylinderGeometry(0.085, 0.07, 0.8, 10);
const hoof = new CylinderGeometry(0.085, 0.095, 0.12, 10);
const body = new CapsuleGeometry(0.44, 0.72, 6, 14);
const neck = new CylinderGeometry(0.15, 0.24, 0.95, 12);
const snout = new CapsuleGeometry(0.12, 0.12, 4, 10);
const ear = new ConeGeometry(0.075, 0.3, 8);
const scarf = new TorusGeometry(0.25, 0.075, 10, 24);
const bone = new CylinderGeometry(1, 1, 1, 8);

/** Mechones de lana sobre el lomo y el pecho: [x, y, z, radio]. */
const PUFFS: readonly (readonly [number, number, number, number])[] = [
  [0, 1.42, -0.45, 0.3],
  [0.22, 1.36, -0.1, 0.28],
  [-0.22, 1.36, -0.1, 0.28],
  [0, 1.4, 0.2, 0.3],
  [0.3, 1.1, -0.5, 0.26],
  [-0.3, 1.1, -0.5, 0.26],
  [0, 1.12, -0.85, 0.24],
  [0.26, 1.05, 0.25, 0.24],
  [-0.26, 1.05, 0.25, 0.24],
];

const damp = MathUtils.damp;
const rad = MathUtils.degToRad;
const clamp = MathUtils.clamp;

interface LlamaProps {
  step: StageStep;
  progress: number;
  celebrating: boolean;
  tilt: number;
  face: RefObject<FaceFrame | null>;
  hands: RefObject<HandFrame | null>;
}

function Llama({ step, progress, celebrating, tilt, face, hands }: LlamaProps) {
  const root = useRef<Group>(null);
  const neckRef = useRef<Group>(null);
  const head = useRef<Group>(null);
  const jaw = useRef<Mesh>(null);
  const eyes = useRef<Group>(null);
  const earL = useRef<Mesh>(null);
  const earR = useRef<Mesh>(null);
  const tail = useRef<Mesh>(null);
  /** Cuándo empezó el último salto (s) y hacia dónde se corre. */
  const jump = useRef({ at: -10, side: 0 });
  const wasCelebrating = useRef(false);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const group = root.current;
    if (!group) return;
    if (celebrating && !wasCelebrating.current) {
      jump.current = { at: t, side: step === "left" ? -1 : step === "right" ? 1 : 0 };
    }
    wasCelebrating.current = celebrating;

    // Salto: una parábola corta; en los deslizamientos, además, se corre de costado.
    const since = t - jump.current.at;
    const hop = since < 0.7 ? Math.sin((since / 0.7) * Math.PI) : 0;
    const sitting = step === "fist" ? progress : 0;
    group.position.y = damp(group.position.y, hop * 0.55 - sitting * 0.28, 14, delta);
    group.position.x = damp(group.position.x, hop * jump.current.side * 0.5, 8, delta);
    group.scale.y = damp(group.scale.y, 1 - sitting * 0.16 + hop * 0.06, 12, delta);
    // Respira y mira un poco de costado (tres cuartos), no de frente como un cartel.
    group.rotation.y = damp(group.rotation.y, -0.42 + Math.sin(t * 0.4) * 0.05, 4, delta);

    const measured = face.current;
    const fresh = measured && performance.now() - measured.t < 700 && measured.landmarks.length > 0;
    // Sin cara a la vista, mira hacia donde está la mano.
    const hand = hands.current?.hands[0];
    const palm = hand ? palmCenter(hand) : null;
    const lookYaw = fresh ? clamp(-measured.yaw, -45, 45) : palm ? (0.5 - palm.x) * 50 : 0;
    const lookPitch = fresh ? clamp(measured.pitch, -30, 30) : palm ? (palm.y - 0.5) * 30 : 0;
    const lookRoll = fresh ? clamp(-measured.roll, -30, 30) : 0;

    if (head.current) {
      // Compensa el giro del cuerpo: de frente a la cámara mira a quien la mueve.
      head.current.rotation.y = damp(head.current.rotation.y, 0.42 + rad(lookYaw), 10, delta);
      head.current.rotation.x = damp(head.current.rotation.x, rad(lookPitch), 10, delta);
      head.current.rotation.z = damp(head.current.rotation.z, rad(lookRoll), 10, delta);
    }
    if (neckRef.current) {
      // Inclinar la mano: la llama agacha o levanta el cuello con ella.
      const bow = step === "tilt-down" || step === "tilt-up" ? clamp(tilt / 45, -1, 1) : 0;
      neckRef.current.rotation.x = damp(
        neckRef.current.rotation.x,
        0.2 + bow * 0.75 + Math.sin(t * 1.3) * 0.02,
        8,
        delta,
      );
    }
    if (jaw.current) {
      const open = fresh ? measured.jaw : hop * 0.6;
      jaw.current.rotation.x = damp(jaw.current.rotation.x, clamp(open, 0, 1) * 0.6, 16, delta);
    }
    if (eyes.current) {
      // Parpadea con la persona; sin cara, sola cada tanto.
      const closed = fresh ? measured.blink > 0.5 : t % 3.6 < 0.14;
      eyes.current.scale.y = damp(eyes.current.scale.y, closed ? 0.12 : 1, 30, delta);
    }
    const twitch = Math.sin(t * 2.2) * 0.08 + hop * 0.5;
    if (earL.current) earL.current.rotation.z = 0.32 + twitch;
    if (earR.current) earR.current.rotation.z = -0.32 - twitch;
    if (tail.current) tail.current.position.x = Math.sin(t * 5) * 0.03 * (1 + hop * 3);
  });

  return (
    <group ref={root} position={[0, 0, 0]}>
      {[
        [0.24, 0.3],
        [-0.24, 0.3],
        [0.24, -0.62],
        [-0.24, -0.62],
      ].map(([x, z], i) => (
        <group key={i} position={[x as number, 0, z as number]}>
          <mesh geometry={leg} position={[0, 0.46, 0]}>
            <meshStandardMaterial color={WOOL_SHADE} roughness={0.9} />
          </mesh>
          <mesh geometry={hoof} position={[0, 0.06, 0]}>
            <meshStandardMaterial color={DARK} roughness={0.6} />
          </mesh>
        </group>
      ))}
      <mesh geometry={body} position={[0, 1.02, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color={WOOL} roughness={0.95} />
      </mesh>
      {PUFFS.map(([x, y, z, r], i) => (
        <mesh key={i} geometry={puff} position={[x, y, z]} scale={r}>
          <meshStandardMaterial color={WOOL} roughness={1} flatShading />
        </mesh>
      ))}
      {/* La manta con los colores del aura. */}
      {[TEAL, CYAN, VIOLET].map((color, i) => (
        <mesh key={color} position={[0, 1.36, -0.42 + i * 0.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.475, 0.475, 0.5, 20, 1, true, -1.15, 2.3]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.35}
            roughness={0.7}
            side={2}
          />
        </mesh>
      ))}
      <mesh ref={tail} geometry={puff} position={[0, 1.2, -0.98]} scale={0.14}>
        <meshStandardMaterial color={WOOL} roughness={1} flatShading />
      </mesh>

      {/* Cuello: gira en su base. */}
      <group ref={neckRef} position={[0, 1.28, 0.28]} rotation={[0.2, 0, 0]}>
        <mesh geometry={neck} position={[0, 0.45, 0]}>
          <meshStandardMaterial color={WOOL} roughness={0.95} />
        </mesh>
        <mesh geometry={scarf} position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <meshStandardMaterial
            color={TEAL}
            emissive={TEAL}
            emissiveIntensity={0.6}
            roughness={0.5}
          />
        </mesh>
        <group ref={head} position={[0, 1, 0.02]} rotation={[-0.2, 0, 0]}>
          <mesh geometry={sphere} scale={[0.25, 0.23, 0.27]}>
            <meshStandardMaterial color={WOOL} roughness={0.9} />
          </mesh>
          <mesh geometry={puff} position={[0, 0.22, 0.02]} scale={0.15}>
            <meshStandardMaterial color={WOOL} roughness={1} flatShading />
          </mesh>
          <mesh geometry={snout} position={[0, -0.04, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial color={FACE} roughness={0.8} />
          </mesh>
          <mesh geometry={sphere} position={[0, 0.0, 0.43]} scale={[0.05, 0.035, 0.03]}>
            <meshStandardMaterial color={DARK} roughness={0.5} />
          </mesh>
          {/* Mandíbula: baja cuando la persona abre la boca. */}
          <mesh ref={jaw} position={[0, -0.12, 0.16]}>
            <boxGeometry args={[0.15, 0.05, 0.24]} />
            <meshStandardMaterial color={WOOL_SHADE} roughness={0.8} />
          </mesh>
          <group ref={eyes} position={[0, 0.06, 0.17]}>
            {[0.175, -0.175].map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh geometry={sphere} scale={0.05}>
                  <meshStandardMaterial color={DARK} roughness={0.2} />
                </mesh>
                <mesh geometry={sphere} position={[0.012, 0.018, 0.04]} scale={0.014}>
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>
          <mesh ref={earL} geometry={ear} position={[0.14, 0.28, -0.04]} rotation={[0, 0, 0.32]}>
            <meshStandardMaterial color={WOOL_SHADE} roughness={0.9} />
          </mesh>
          <mesh ref={earR} geometry={ear} position={[-0.14, 0.28, -0.04]} rotation={[0, 0, -0.32]}>
            <meshStandardMaterial color={WOOL_SHADE} roughness={0.9} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Cuánto se agrandan los puntos 3D de la mano (llegan en metros). */
const HAND_SCALE = 4.4;
/** Plano en el que flotan las manos (delante de la llama). */
const HAND_Z = 1.9;
const UP = new Vector3(0, 1, 0);

/**
 * Las manos de la persona en 3D: una esfera por articulación y un cilindro por hueso, con
 * los puntos 3D del modelo (la forma) ubicados donde la cámara ve la palma (el lugar),
 * espejado como en un espejo.
 */
function Hands({ frame, pose }: { frame: RefObject<HandFrame | null>; pose: Pose }) {
  const groups = useRef<(Group | null)[]>([]);
  const { viewport, camera } = useThree();
  const tmp = useMemo(
    () => ({ a: new Vector3(), b: new Vector3(), dir: new Vector3(), q: new Quaternion() }),
    [],
  );
  const smooth = useRef<Vector3[][]>([[], []]);

  useFrame((_, delta) => {
    const current = frame.current;
    const fresh = current && performance.now() - current.t < 400;
    const view = viewport.getCurrentViewport(camera, [0, 1.3, HAND_Z]);
    for (let h = 0; h < 2; h++) {
      const group = groups.current[h];
      if (!group) continue;
      const world: HandLandmarks | undefined = fresh ? current.world[h] : undefined;
      const image: HandLandmarks | undefined = fresh ? current.hands[h] : undefined;
      const visible = Boolean(world && image && world.length >= 21 && image.length >= 21);
      group.visible = visible;
      if (!visible || !world || !image) continue;
      const palm = palmCenter(image);
      // El centro de la palma en 3D (los puntos del modelo están centrados en la mano).
      const anchor = palmCenter(world);
      const points = (smooth.current[h] ??= []);
      for (let i = 0; i < 21; i++) {
        const p = world[i] ?? { x: 0, y: 0, z: 0 };
        // Espejo: x al revés; la y de la imagen va hacia abajo y la z, hacia el fondo.
        tmp.a.set(
          (0.5 - palm.x) * view.width * 0.82 - (p.x - anchor.x) * HAND_SCALE,
          1.3 + (0.5 - palm.y) * view.height * 0.82 - (p.y - anchor.y) * HAND_SCALE,
          HAND_Z - (p.z ?? 0) * HAND_SCALE,
        );
        const target = (points[i] ??= tmp.a.clone());
        target.lerp(tmp.a, 1 - Math.exp(-22 * delta));
        const joint = group.children[i];
        if (joint) joint.position.copy(target);
      }
      HAND_CONNECTIONS.forEach(([from, to], i) => {
        const mesh = group.children[21 + i];
        const a = points[from];
        const b = points[to];
        if (!mesh || !a || !b) return;
        tmp.dir.subVectors(b, a);
        const length = tmp.dir.length() || 1e-6;
        mesh.position.copy(a).addScaledVector(tmp.dir, 0.5);
        mesh.quaternion.copy(tmp.q.setFromUnitVectors(UP, tmp.dir.divideScalar(length)));
        mesh.scale.set(0.024, length, 0.024);
      });
    }
  });

  const pinching = pose === "pinch";
  return (
    <>
      {[0, 1].map((h) => (
        <group
          key={h}
          ref={(node) => {
            groups.current[h] = node;
          }}
          visible={false}
        >
          {Array.from({ length: 21 }, (_, i) => {
            const tip = i > 0 && i % 4 === 0;
            const hot = pinching && (i === 4 || i === 8);
            return (
              <mesh key={i} geometry={sphere} scale={tip ? 0.05 : 0.038}>
                <meshStandardMaterial
                  color={hot ? "#ffffff" : tip ? CYAN : "#e8fffa"}
                  emissive={hot ? "#ffb86b" : TEAL}
                  emissiveIntensity={hot ? 2.2 : tip ? 1.1 : 0.55}
                  roughness={0.35}
                />
              </mesh>
            );
          })}
          {HAND_CONNECTIONS.map((_, i) => (
            <mesh key={`b${i}`} geometry={bone}>
              <meshStandardMaterial
                color={TEAL}
                emissive={TEAL}
                emissiveIntensity={0.7}
                transparent
                opacity={0.85}
                roughness={0.4}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

/** El piso: un disco con anillos de luz que late al completar un paso. */
function Floor({ celebrating }: { celebrating: boolean }) {
  const ring = useRef<Mesh>(null);
  useFrame((state, delta) => {
    if (!ring.current) return;
    const target = celebrating ? 1.35 : 1 + Math.sin(state.clock.elapsedTime * 1.4) * 0.03;
    const next = damp(ring.current.scale.x, target, 6, delta);
    ring.current.scale.setScalar(next);
  });
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <circleGeometry args={[3.2, 64]} />
        <meshStandardMaterial color="#06181a" roughness={1} />
      </mesh>
      <mesh ref={ring} position={[0, 0, 0.01]}>
        <ringGeometry args={[1.25, 1.32, 64]} />
        <meshBasicMaterial color={TEAL} transparent opacity={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.005]}>
        <ringGeometry args={[2.2, 2.23, 64]} />
        <meshBasicMaterial color={VIOLET} transparent opacity={0.45} />
      </mesh>
    </group>
  );
}

function Ready({ onReady }: { onReady?: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    onReady?.();
  });
  return null;
}

export default function LlamaStage({
  step,
  progress,
  celebrating,
  tilt,
  face,
  pose,
  paused = false,
  onReady,
}: LlamaStageProps) {
  const frame = useRef<HandFrame | null>(null);
  useEffect(() => onHandFrame((next) => (frame.current = next)), []);

  return (
    <Canvas
      aria-hidden
      dpr={[1, 1.75]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 1.75, 6.4], fov: 34 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ camera }) => camera.lookAt(0, 1.3, 0)}
    >
      <hemisphereLight args={["#dffcf5", "#0a1416", 0.9]} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} />
      <pointLight position={[-3, 2.2, 1.5]} intensity={18} color={TEAL} />
      <pointLight position={[3, 1.2, -2]} intensity={14} color={VIOLET} />
      <group position={[0, -0.15, 0]}>
        <Floor celebrating={celebrating} />
        <Llama
          step={step}
          progress={progress}
          celebrating={celebrating}
          tilt={tilt}
          face={face}
          hands={frame}
        />
      </group>
      <Hands frame={frame} pose={pose} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
