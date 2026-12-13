"use client";

/**
 * Piezas comunes de las escenas 3D de los juegos con sensor (trae three.js: importar solo
 * desde escenas con carga diferida, nunca desde `motion-stage`).
 *
 * (Antes de bajar la escena: `useGameScene()` de `./use-game-scene` dice si hay 3D.)
 * - `<GameCanvas active>`: el `<Canvas>` de r3f con las reglas de rendimiento (dpr acotado,
 *   sin sombras, quieto cuando `active` es `false` o la pestaña está oculta) y `SceneBoundary`.
 * - `<GradientEnvironment>`: reflejos (`scene.environment`) a partir de un degradé de cielo,
 *   sin bajar ningún HDR.
 * - `useNamedTexture(nombre)`: una textura del catálogo (`docs/TEXTURES.md`).
 * - `GlowSprites`: destellos aditivos instanciados que miran a la cámara (el "bloom" de estas
 *   escenas: sin posprocesado ni sombras).
 */
import { Canvas, useThree, type CanvasProps } from "@react-three/fiber";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AdditiveBlending,
  BackSide,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
} from "three";

import { SceneBoundary } from "@/components/three/scene-boundary";
import type { TextureName } from "@/lib/games/motion/textures";

import { MotionSceneNotice } from "./motion-stage";
import { getTexture, releaseTexture } from "./textures";

function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

function Ready({ onReady }: { onReady: () => void }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
    onReady();
  }, [invalidate, onReady]);
  return null;
}

export interface GameCanvasProps {
  /** `false`: no se dibuja (pausa). Con la pestaña oculta tampoco. */
  active: boolean;
  camera?: CanvasProps["camera"];
  children: ReactNode;
}

/** El lienzo 3D de un juego, a pantalla completa, con su reemplazo si WebGL falla. */
export function GameCanvas({ active, camera, children }: GameCanvasProps) {
  const visible = useDocumentVisible();
  const [ready, setReady] = useState(false);
  const onReady = useMemo(() => () => setReady(true), []);
  return (
    <SceneBoundary fallback={<MotionSceneNotice />}>
      <div
        data-scene="3d"
        data-scene-ready={ready ? "" : undefined}
        className="absolute inset-0 transition-opacity duration-(--duration-slow)"
        style={{ opacity: ready ? 1 : 0 }}
      >
        <Canvas
          aria-hidden
          dpr={[1, 1.5]}
          frameloop={active && visible ? "always" : "never"}
          camera={camera}
          gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        >
          {children}
          <Ready onReady={onReady} />
        </Canvas>
      </div>
    </SceneBoundary>
  );
}

/** Una textura del catálogo, liberada al desmontar. */
export function useNamedTexture(name: TextureName, repeatU = 1, repeatV = 1): Texture {
  const texture = useMemo(
    () => getTexture(name, { repeat: [repeatU, repeatV] }),
    [name, repeatU, repeatV],
  );
  useEffect(() => () => releaseTexture(texture), [texture]);
  return texture;
}

const ENV_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ENV_FRAGMENT = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform vec3 uAccent;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 color = dir.y > 0.0
    ? mix(uHorizon, uTop, pow(dir.y, 0.6))
    : mix(uHorizon, uBottom, pow(-dir.y, 0.5));
  float sun = max(dot(dir, normalize(uSunDir)), 0.0);
  color += uSun * (pow(sun, 40.0) * 3.0 + pow(sun, 6.0) * 0.4);
  // Dos manchas de color a los costados, cerca del horizonte: reflejos con carácter.
  float band = exp(-dir.y * dir.y * 14.0);
  color += uAccent * band * pow(max(dir.x, 0.0), 2.0) * 1.4;
  color += uAccent.bgr * band * pow(max(-dir.x, 0.0), 2.0) * 1.4;
  gl_FragColor = vec4(color, 1.0);
}`;

export interface GradientEnvironmentProps {
  top: string;
  horizon: string;
  bottom: string;
  sun?: string;
  sunDirection?: readonly [number, number, number];
  /** Color de las luces laterales (neón en la ciudad). Negro = sin ellas. */
  accent?: string;
}

/**
 * Mapa de entorno generado: un degradé de cielo con su sol, pasado por PMREM. Da reflejos a
 * la chapa, al vidrio y al asfalto mojado sin descargar nada.
 */
export function GradientEnvironment({
  top,
  horizon,
  bottom,
  sun = "#000000",
  sunDirection = [0, 0.4, -1],
  accent = "#000000",
}: GradientEnvironmentProps) {
  const gl = useThree((state) => state.gl);
  const [sx, sy, sz] = sunDirection;
  const target = useMemo(() => {
    const material = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: ENV_VERTEX,
      fragmentShader: ENV_FRAGMENT,
      uniforms: {
        uTop: { value: new Color(top) },
        uHorizon: { value: new Color(horizon) },
        uBottom: { value: new Color(bottom) },
        uSun: { value: new Color(sun) },
        uSunDir: { value: [sx, sy, sz] },
        uAccent: { value: new Color(accent) },
      },
    });
    const geometry = new SphereGeometry(10, 32, 16);
    const source = new Scene();
    source.add(new Mesh(geometry, material));
    const generator = new PMREMGenerator(gl);
    const result = generator.fromScene(source, 0.04);
    generator.dispose();
    geometry.dispose();
    material.dispose();
    return result;
  }, [gl, top, horizon, bottom, sun, sx, sy, sz, accent]);
  useEffect(() => () => target.dispose(), [target]);
  return <primitive object={target.texture} attach="environment" />;
}

const GLOW_VERTEX = /* glsl */ `
attribute vec3 aOffset;
attribute vec2 aScale;
attribute vec3 aColor;
varying vec2 vUv;
varying vec3 vColor;
void main() {
  vUv = uv;
  vColor = aColor;
  vec4 view = viewMatrix * vec4(aOffset, 1.0);
  view.xy += position.xy * aScale;
  gl_Position = projectionMatrix * view;
}`;

const GLOW_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uFogDensity;
varying vec2 vUv;
varying vec3 vColor;
void main() {
  float glow = texture2D(uMap, vUv).r;
  float depth = gl_FragCoord.z / gl_FragCoord.w;
  float fog = exp(-uFogDensity * uFogDensity * depth * depth);
  gl_FragColor = vec4(vColor * glow * fog, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Un lote de destellos aditivos que siempre miran a la cámara: una sola llamada de dibujo
 * para todos. `set()` mueve uno (escala 0 = apagado) y `commit()` sube los cambios. El color
 * puede pasar de 1 para que el centro queme a blanco.
 */
export class GlowSprites {
  readonly mesh: Mesh;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly material: ShaderMaterial;
  private readonly offset: InstancedBufferAttribute;
  private readonly scale: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;

  constructor(
    readonly count: number,
    map: Texture,
    fogDensity = 0,
  ) {
    const quad = new PlaneGeometry(1, 1);
    this.geometry.index = quad.index;
    this.geometry.setAttribute("position", quad.getAttribute("position"));
    this.geometry.setAttribute("uv", quad.getAttribute("uv"));
    this.offset = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.scale = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
    this.color = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.geometry.setAttribute("aOffset", this.offset);
    this.geometry.setAttribute("aScale", this.scale);
    this.geometry.setAttribute("aColor", this.color);
    this.geometry.instanceCount = count;
    this.material = new ShaderMaterial({
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      uniforms: { uMap: { value: map }, uFogDensity: { value: fogDensity } },
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  set(
    index: number,
    x: number,
    y: number,
    z: number,
    scaleX: number,
    scaleY: number,
    r: number,
    g: number,
    b: number,
  ): void {
    this.offset.setXYZ(index, x, y, z);
    this.scale.setXY(index, scaleX, scaleY);
    this.color.setXYZ(index, r, g, b);
  }

  hide(index: number): void {
    this.scale.setXY(index, 0, 0);
  }

  commit(): void {
    this.offset.needsUpdate = true;
    this.scale.needsUpdate = true;
    this.color.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
