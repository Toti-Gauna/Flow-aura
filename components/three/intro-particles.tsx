"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type Points,
  type ShaderMaterial,
} from "three";

import { FLOW_LOGO } from "@/components/brand/flow-logo";
import { particleField } from "@/lib/three/particles";

export interface IntroParticlesProps {
  /** Segundos desde que arrancó la intro (se lee en cada cuadro, fuera del render). */
  elapsed: () => number;
  /** Primer cuadro dibujado. */
  onReady?: () => void;
}

const COUNT = 2600;
/** Segundos de intro pasados los cuales la escena ya no arranca. */
const LATEST_START = 0.9;
/** Píxeles por unidad del logo al rasterizarlo para elegir los puntos. */
const RASTER = 2;
/** El logo de la intro mide `min(74vw, 680px)`: las partículas caen justo sobre él. */
const logoWidthPx = (viewportPx: number) => Math.min(viewportPx * 0.74, 680);

/** Dibuja el logo en un canvas fuera de pantalla y elige los puntos de llegada. */
function sampleLogo(): BufferGeometry {
  const width = FLOW_LOGO.width * RASTER;
  const height = FLOW_LOGO.height * RASTER;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Sin canvas 2D para la intro 3D");
  context.scale(RASTER, RASTER);
  context.strokeStyle = "#fff";
  context.fillStyle = "#fff";
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = FLOW_LOGO.stroke;
  for (const d of Object.values(FLOW_LOGO.strokes)) context.stroke(new Path2D(d));
  const { ring } = FLOW_LOGO;
  context.lineWidth = ring.stroke;
  context.beginPath();
  context.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2);
  context.stroke();
  context.fill(new Path2D(FLOW_LOGO.play));

  const image = context.getImageData(0, 0, width, height);
  const field = particleField(
    { data: image.data, width, height, scale: RASTER },
    COUNT,
    FLOW_LOGO.width * 0.85,
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(field.targets, 3));
  geometry.setAttribute("aStart", new BufferAttribute(field.starts, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(field.seeds, 1));
  return geometry;
}

const VERTEX = /* glsl */ `
  attribute vec3 aStart;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixel;
  varying float vAlpha;
  varying float vHot;

  void main() {
    // Convergen desde la esfera mientras se dibuja el wireframe y llegan con el relleno.
    float t = clamp((uTime - 0.05 - aSeed * 0.45) / 0.7, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - t, 3.0);
    // La esfera gira mientras espera: llegan en remolino.
    float angle = (1.0 - e) * (2.4 + aSeed * 1.6);
    vec3 start = aStart;
    start.xz = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * start.xz;
    vec3 p = mix(start, position, e);
    // Titilan sobre el logo.
    p.xy += vec2(sin(uTime * 3.1 + aSeed * 60.0), cos(uTime * 2.7 + aSeed * 47.0)) * 0.8 * e;
    // Con el barrido de luz se dispersan hacia afuera y hacia la cámara.
    float d = clamp((uTime - 1.7 - aSeed * 0.4) / 1.2, 0.0, 1.0);
    vec2 away = normalize(position.xy + vec2(0.001, 0.001));
    p += vec3(away * 150.0, 170.0) * d * d * (0.5 + aSeed);

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = uPixel * (1.0 + (1.0 - e) * 0.8 + d * 2.2) * (5.0 / -view.z);
    // Sobre el logo quedan destellos sueltos: el relleno se sigue leyendo limpio.
    float glint = pow(0.5 + 0.5 * sin(uTime * 5.0 + aSeed * 90.0), 6.0);
    float onLogo = mix(1.0, 0.04 + 0.96 * glint, smoothstep(0.8, 1.0, e) * (1.0 - d));
    vAlpha = smoothstep(0.0, 0.2, uTime - aSeed * 0.12) * (1.0 - d * d) * onLogo;
    vHot = max(glint * e, d);
  }
`;

const FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vHot;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    float halo = smoothstep(0.5, 0.0, r);
    float core = smoothstep(0.2, 0.0, r);
    float a = (halo * halo * 0.7 + core * 0.8) * vAlpha;
    // Más claras que el relleno del logo: encima de él suman luz, no lo manchan.
    vec3 teal = vec3(0.45, 1.0, 0.88);
    vec3 color = mix(teal, vec3(1.0), core * (0.4 + vHot * 0.6));
    // Sin premultiplicar: la mezcla aditiva multiplica por alfa una sola vez.
    gl_FragColor = vec4(color, a);
  }
`;

function Field({ elapsed, onReady }: IntroParticlesProps) {
  const points = useRef<Points>(null);
  const shader = useRef<ShaderMaterial>(null);
  /** Si la escena llega tarde, su línea de tiempo se corre (hasta 0,6 s) para no perderse. */
  const offset = useRef<number | null>(null);
  const [geometry] = useState(sampleLogo);
  const [uniforms] = useState(() => ({ uTime: { value: 0 }, uPixel: { value: 2 } }));

  useFrame((state) => {
    const material = shader.current;
    const field = points.current;
    if (!material || !field) return;
    const { size, viewport } = state;
    // Unidades del logo a unidades de la escena: el logo 3D tapa exactamente al SVG.
    const scale = (logoWidthPx(size.width) / FLOW_LOGO.width) * (viewport.width / size.width);
    field.scale.setScalar(scale);
    if (offset.current === null) {
      const late = elapsed();
      // Demasiado tarde (el logo ya se llenó): la intro sigue con sus partículas 2D.
      if (late > LATEST_START) return void state.set({ frameloop: "never" });
      offset.current = Math.min(Math.max(late, 0), 0.6);
      onReady?.();
    }
    material.uniforms.uTime!.value = elapsed() - offset.current;
    material.uniforms.uPixel!.value = 3.2 * viewport.dpr;
  });

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={shader}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}

/**
 * Intro 3D (tiers con WebGL para escenas extra): unas 2600 partículas teal giran en una
 * esfera, convergen sobre el wireframe del logo justo antes del relleno, titilan y se
 * dispersan hacia la cámara con el barrido de luz. Va sobre el logo SVG pero sobre él solo
 * quedan destellos sueltos: el logo sigue siendo el protagonista. Sin WebGL, la intro 2D.
 */
export default function IntroParticles(props: IntroParticlesProps) {
  return (
    <Canvas
      aria-hidden
      dpr={[1, 1.5]}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, 5], fov: 50, near: 0.1, far: 50 }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <Field {...props} />
    </Canvas>
  );
}
