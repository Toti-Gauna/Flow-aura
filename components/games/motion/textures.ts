import { LinearSRGBColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from "three";

import {
  parseTextureManifest,
  textureManifestUrl,
  textureSpec,
  textureUrl,
  type TextureName,
} from "@/lib/games/motion/textures";
import { seededRandom, type Random } from "@/lib/games/random";

/**
 * Texturas por nombre para los juegos 3D.
 *
 *   const map = getTexture("asphalt", { repeat: [3, 40] });
 *
 * Devuelve enseguida una textura generada en un canvas (determinista, sin red). Si
 * `public/textures/manifest.json` lista ese nombre, cuando llega `public/textures/<nombre>.webp`
 * la imagen se cambia en la misma textura: los materiales no se enteran. El manifiesto se
 * pide una sola vez, así que un archivo que no existe nunca da 404.
 * La lista de nombres, tamaños y prompts: `docs/TEXTURES.md`.
 */

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

interface Options {
  /** Repeticiones en u y v (solo texturas con `tiling`). */
  repeat?: readonly [number, number];
}

const issued = new Map<TextureName, Texture[]>();
const images = new Map<TextureName, HTMLCanvasElement | HTMLImageElement>();
let manifest: Promise<Set<TextureName>> | null = null;

function loadManifest(): Promise<Set<TextureName>> {
  manifest ??= fetch(textureManifestUrl(BASE))
    .then((response) => (response.ok ? response.json() : null))
    .then(parseTextureManifest)
    .catch(() => new Set<TextureName>());
  return manifest;
}

function requestOverride(name: TextureName): void {
  void loadManifest().then((available) => {
    if (!available.has(name)) return;
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      images.set(name, image);
      for (const texture of issued.get(name) ?? []) {
        texture.image = image;
        texture.needsUpdate = true;
      }
    };
    image.src = textureUrl(name, BASE);
  });
}

/** La textura con ese nombre. Cada llamada da una textura propia (con su `repeat`). */
export function getTexture(name: TextureName, options: Options = {}): Texture {
  const spec = textureSpec(name);
  let image = images.get(name);
  const first = !image;
  if (!image) {
    image = paint(name);
    images.set(name, image);
  }
  const texture = new Texture(image);
  texture.colorSpace = spec.space === "srgb" ? SRGBColorSpace : LinearSRGBColorSpace;
  if (spec.tiling) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    if (options.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
  }
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const list = issued.get(name) ?? [];
  list.push(texture);
  issued.set(name, list);
  if (first) requestOverride(name);
  return texture;
}

/** Suelta una textura pedida con `getTexture` (al desmontar la escena). */
export function releaseTexture(texture: Texture): void {
  for (const list of issued.values()) {
    const index = list.indexOf(texture);
    if (index >= 0) list.splice(index, 1);
  }
  texture.dispose();
}

// ── Generadores ──────────────────────────────────────────────────────────────────────────

/** Ruido de valor que se repite sin costuras: `cells` celdas por lado, varias octavas. */
function tileNoise(size: number, cells: number, octaves: number, random: Random): Float32Array {
  const out = new Float32Array(size * size);
  let amplitude = 1;
  let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const n = cells << octave;
    const lattice = new Float32Array(n * n);
    for (let i = 0; i < lattice.length; i++) lattice[i] = random();
    const scale = n / size;
    for (let y = 0; y < size; y++) {
      const fy = y * scale;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const row0 = (y0 % n) * n;
      const row1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const fx = x * scale;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % n;
        const xb = (x0 + 1) % n;
        const top = lattice[row0 + xa]! + (lattice[row0 + xb]! - lattice[row0 + xa]!) * sx;
        const bottom = lattice[row1 + xa]! + (lattice[row1 + xb]! - lattice[row1 + xa]!) * sx;
        out[y * size + x]! += (top + (bottom - top) * sy) * amplitude;
      }
    }
    total += amplitude;
    amplitude *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")!];
}

type Rgb = readonly [number, number, number];

/** Pinta un ruido como rampa de color entre `dark` y `light`, con grano fino encima. */
function noiseFill(
  size: number,
  cells: number,
  octaves: number,
  seed: number,
  dark: Rgb,
  light: Rgb,
  grain = 0,
  contrast = 1,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const random = seededRandom(seed);
  const [canvas, ctx] = canvasOf(size, size);
  const noise = tileNoise(size, cells, octaves, random);
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let i = 0; i < noise.length; i++) {
    const value = Math.min(1, Math.max(0, (noise[i]! - 0.5) * contrast + 0.5));
    const speck = grain ? (random() - 0.5) * grain : 0;
    data[i * 4] = dark[0] + (light[0] - dark[0]) * value + speck;
    data[i * 4 + 1] = dark[1] + (light[1] - dark[1]) * value + speck;
    data[i * 4 + 2] = dark[2] + (light[2] - dark[2]) * value + speck;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return [canvas, ctx];
}

function paint(name: TextureName): HTMLCanvasElement {
  switch (name) {
    case "asphalt": {
      const [canvas, ctx] = noiseFill(512, 8, 5, 11, [16, 17, 22], [44, 46, 54], 16, 1.5);
      const random = seededRandom(12);
      // Piedritas claras del agregado.
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = `rgba(190,196,210,${0.05 + random() * 0.16})`;
        ctx.fillRect(random() * 512, random() * 512, 1 + random() * 1.4, 1 + random() * 1.4);
      }
      return canvas;
    }
    case "asphalt-rough": {
      // Verde = rugosidad: charcos lisos (oscuro) entre asfalto seco (claro).
      const [canvas] = noiseFill(256, 3, 4, 21, [0, 0, 0], [255, 255, 255], 10, 3.2);
      return canvas;
    }
    case "road-markings": {
      const [canvas, ctx] = canvasOf(256, 512);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = "#fff";
      // Bordes continuos y tres líneas punteadas: cuatro carriles.
      ctx.fillRect(256 * 0.035, 0, 5, 512);
      ctx.fillRect(256 * 0.965 - 5, 0, 5, 512);
      for (const u of [0.2675, 0.5, 0.7325]) ctx.fillRect(256 * u - 2, 40, 4, 200);
      return canvas;
    }
    case "windows": {
      const [canvas, ctx] = canvasOf(256, 512);
      const random = seededRandom(31);
      ctx.fillStyle = "#06070c";
      ctx.fillRect(0, 0, 256, 512);
      const warm = ["#ffd9a0", "#ffc27a", "#fff1d0", "#9fd8ff", "#7b5cff", "#00ddb3"];
      for (let row = 0; row < 32; row++) {
        const lit = random() < 0.12 ? 0.9 : 0.34;
        for (let column = 0; column < 8; column++) {
          const on = random() < lit;
          ctx.fillStyle = on
            ? warm[Math.floor(random() * (random() < 0.85 ? 3 : warm.length))]!
            : "#0c0e18";
          ctx.globalAlpha = on ? 0.55 + random() * 0.45 : 1;
          ctx.fillRect(column * 32 + 5, row * 16 + 4, 22, 9);
        }
      }
      ctx.globalAlpha = 1;
      return canvas;
    }
    case "skyline": {
      const [canvas, ctx] = canvasOf(1024, 256);
      const random = seededRandom(41);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 1024, 256);
      const neon = ["#ff3b8d", "#7b5cff", "#22d3ee", "#00ddb3", "#ffb547"];
      for (let layer = 0; layer < 2; layer++) {
        let x = 0;
        while (x < 1024) {
          const width = 14 + random() * 34;
          const height = (layer ? 30 : 60) + random() * (layer ? 90 : 150) * random();
          const top = 256 - height;
          ctx.fillStyle = layer ? "#0b0d1c" : "#070815";
          ctx.fillRect(x, top, width, height);
          for (let wy = top + 4; wy < 252; wy += 5) {
            for (let wx = x + 2; wx < x + width - 2; wx += 4) {
              if (random() < 0.22) {
                ctx.fillStyle = random() < 0.8 ? "rgba(255,214,150,0.75)" : "rgba(150,210,255,0.8)";
                ctx.fillRect(wx, wy, 2, 2);
              }
            }
          }
          if (random() < 0.3) {
            ctx.fillStyle = neon[Math.floor(random() * neon.length)]!;
            ctx.fillRect(x + 1, top, width - 2, 2);
          }
          if (random() < 0.12) {
            ctx.fillStyle = "#ff4d5e";
            ctx.fillRect(x + width / 2, top - 10, 1.5, 10);
          }
          x += width + random() * 4;
        }
      }
      return canvas;
    }
    case "stars": {
      const [canvas, ctx] = canvasOf(512, 512);
      const random = seededRandom(51);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 520; i++) {
        const bright = random();
        ctx.fillStyle = `rgba(${200 + random() * 55},${210 + random() * 45},255,${0.25 + bright * bright * 0.75})`;
        const r = bright > 0.94 ? 1.3 : 0.7;
        ctx.beginPath();
        ctx.arc(random() * 512, random() * 512, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return canvas;
    }
    case "stripes": {
      const [canvas, ctx] = canvasOf(256, 256);
      ctx.fillStyle = "#e9edf5";
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#ff3b5c";
      for (let i = -2; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 64, 0);
        ctx.lineTo(i * 64 + 32, 0);
        ctx.lineTo(i * 64 + 32 + 256, 256);
        ctx.lineTo(i * 64 + 256, 256);
        ctx.fill();
      }
      return canvas;
    }
    case "grass": {
      const [canvas, ctx] = noiseFill(512, 6, 5, 61, [38, 84, 46], [128, 176, 84], 14, 1.7);
      const random = seededRandom(62);
      for (let i = 0; i < 2600; i++) {
        ctx.strokeStyle = `rgba(${150 + random() * 80},${200 + random() * 40},${90 + random() * 40},${0.08 + random() * 0.14})`;
        const x = random() * 512;
        const y = random() * 512;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (random() - 0.5) * 4, y - 2 - random() * 5);
        ctx.stroke();
      }
      return canvas;
    }
    case "rock": {
      const [canvas, ctx] = noiseFill(512, 5, 6, 71, [58, 52, 56], [176, 164, 152], 12, 2);
      const random = seededRandom(72);
      ctx.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        ctx.strokeStyle = `rgba(20,16,20,${0.1 + random() * 0.2})`;
        let x = random() * 512;
        let y = random() * 512;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let step = 0; step < 6; step++) {
          x += 6 + random() * 16;
          y += (random() - 0.5) * 12;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      return canvas;
    }
    case "sand":
      return noiseFill(256, 6, 4, 81, [196, 170, 124], [240, 222, 180], 12, 1.4)[0];
    case "water":
      return noiseFill(256, 5, 4, 91, [0, 0, 0], [255, 255, 255], 0, 2.2)[0];
    case "noise":
      return noiseFill(256, 8, 5, 101, [0, 0, 0], [255, 255, 255], 0, 1.6)[0];
    case "metal": {
      const [canvas, ctx] = noiseFill(256, 4, 3, 111, [196, 202, 212], [240, 244, 250], 6, 1);
      const random = seededRandom(112);
      // Cepillado: rayas finas a lo largo.
      for (let y = 0; y < 256; y++) {
        ctx.fillStyle = `rgba(${random() < 0.5 ? "255,255,255" : "70,80,100"},${random() * 0.07})`;
        ctx.fillRect(0, y, 256, 1);
      }
      return canvas;
    }
    case "cloud": {
      const [canvas, ctx] = canvasOf(256, 256);
      const random = seededRandom(121);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 256, 256);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 26; i++) {
        const angle = random() * Math.PI * 2;
        const reach = random() * 62;
        const x = 128 + Math.cos(angle) * reach * 1.25;
        const y = 138 + Math.sin(angle) * reach * 0.55;
        const r = 26 + random() * 44;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, "rgba(255,255,255,0.3)");
        gradient.addColorStop(0.55, "rgba(255,255,255,0.1)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
      }
      return canvas;
    }
    case "glow": {
      const [canvas, ctx] = canvasOf(128, 128);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 128, 128);
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.18, "rgba(255,255,255,0.55)");
      gradient.addColorStop(0.45, "rgba(255,255,255,0.16)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      return canvas;
    }
  }
}
