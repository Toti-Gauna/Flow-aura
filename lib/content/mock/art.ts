import { oklchToHex } from "@/lib/aura/color";

import type { TitleType } from "../types";
import type { GenreId } from "./genres";
import { createRandom, slugify, type Random } from "./random";
import { TITLE_SEEDS } from "./seeds";

/**
 * Arte original y determinista para el catálogo mock: pósters (2:3), backdrops (16:9)
 * y logos de canal en SVG. Los colores y el motivo salen del género principal y de una
 * semilla por título; la paleta aura se extrae después de este arte (scripts/content-art.ts).
 */

type Motif = "orbs" | "rings" | "horizon" | "grid" | "shards" | "waves";

const SCHEMES: Record<GenreId, { hues: readonly [number, number, number]; motif: Motif }> = {
  accion: { hues: [35, 55, 230], motif: "shards" },
  aventura: { hues: [150, 75, 200], motif: "horizon" },
  animacion: { hues: [330, 210, 95], motif: "orbs" },
  "ciencia-ficcion": { hues: [210, 290, 340], motif: "grid" },
  comedia: { hues: [85, 350, 45], motif: "orbs" },
  crimen: { hues: [250, 20, 60], motif: "shards" },
  documental: { hues: [145, 110, 60], motif: "horizon" },
  drama: { hues: [55, 215, 275], motif: "waves" },
  familia: { hues: [125, 70, 230], motif: "orbs" },
  fantasia: { hues: [300, 185, 340], motif: "rings" },
  misterio: { hues: [255, 195, 300], motif: "rings" },
  musica: { hues: [340, 285, 200], motif: "waves" },
  romance: { hues: [10, 40, 320], motif: "orbs" },
  terror: { hues: [25, 310, 40], motif: "rings" },
  thriller: { hues: [225, 15, 250], motif: "grid" },
};

export interface ArtSeed {
  slug: string;
  name: string;
  type: TitleType;
  genres: readonly GenreId[];
}

interface Look {
  motif: Motif;
  /** Colores vivos de las formas. */
  vivid: [string, string, string];
  /** Fondo oscuro en dos tonos. */
  dark: [string, string];
  random: Random;
}

function lookFor(seed: ArtSeed): Look {
  const random = createRandom(`art:${seed.slug}`);
  const genre = seed.genres[0] ?? "drama";
  const scheme = SCHEMES[genre];
  const jitter = () => random.int(-14, 14);
  const hues = scheme.hues.map((h) => (h + jitter() + 360) % 360) as [number, number, number];
  const dim = genre === "terror" ? 0.6 : 1;
  const vivid = hues.map((h, i) =>
    oklchToHex({ l: (0.68 - i * 0.04) * dim + (1 - dim) * 0.3, c: 0.17, h }),
  ) as [string, string, string];
  const dark: [string, string] = [
    oklchToHex({ l: 0.2, c: 0.05, h: hues[0] }),
    oklchToHex({ l: 0.12, c: 0.03, h: hues[1] }),
  ];
  // Con dos géneros, a veces manda el motivo del segundo: más variedad dentro del género.
  const second = seed.genres[1];
  const motif = second && random.chance(0.4) ? SCHEMES[second].motif : scheme.motif;
  return { motif, vivid, dark, random };
}

/** Colores dominantes del arte, sin pasar por la extracción (fallback). */
export function artColors(seed: ArtSeed): [string, string, string] {
  return lookFor(seed).vivid;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function motifShapes(look: Look, w: number, h: number): string {
  const { random, vivid } = look;
  const [a, b, c] = vivid;
  switch (look.motif) {
    case "orbs":
      return [a, b, c, a]
        .map((color, i) => {
          const r = r1(w * (0.22 + random.next() * 0.2));
          const cx = r1(w * (0.15 + random.next() * 0.7));
          const cy = r1(h * (0.12 + random.next() * 0.55));
          return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" opacity="${i === 3 ? 0.35 : 0.8}" filter="url(#soft)"/>`;
        })
        .join("");
    case "rings": {
      const cx = r1(w * (0.35 + random.next() * 0.3));
      const cy = r1(h * (0.3 + random.next() * 0.15));
      const base = Math.min(w, h) * 0.12;
      const rings = Array.from({ length: 6 }, (_, i) => {
        const color = [a, b, c][i % 3];
        return `<circle cx="${cx}" cy="${cy}" r="${r1(base * (1 + i * 0.6))}" fill="none" stroke="${color}" stroke-width="${r1(3 + (5 - i))}" opacity="${r1(0.9 - i * 0.12)}"/>`;
      }).join("");
      return `<circle cx="${cx}" cy="${cy}" r="${r1(base * 2.6)}" fill="${a}" opacity="0.45" filter="url(#soft)"/>${rings}`;
    }
    case "horizon": {
      const sunY = r1(h * (0.32 + random.next() * 0.1));
      const sunX = r1(w * (0.3 + random.next() * 0.4));
      const layers = [c, b, a].map((color, i) => {
        const base = h * (0.55 + i * 0.1);
        const points = Array.from({ length: 7 }, (_, k) => {
          const x = (w / 6) * k;
          const y = base - random.next() * h * (0.16 - i * 0.03);
          return `${r1(x)},${r1(y)}`;
        });
        return `<polygon points="0,${h} ${points.join(" ")} ${w},${h}" fill="${color}" opacity="${r1(0.55 + i * 0.15)}"/>`;
      });
      return `<circle cx="${sunX}" cy="${sunY}" r="${r1(w * 0.18)}" fill="${b}" filter="url(#soft)"/><circle cx="${sunX}" cy="${sunY}" r="${r1(w * 0.1)}" fill="${b}"/>${layers.join("")}`;
    }
    case "grid": {
      const horizon = r1(h * (0.42 + random.next() * 0.18));
      const vanishing = r1(w * (0.2 + random.next() * 0.6));
      const sun = random.pick([a, b, c]);
      const sunR = r1(w * (0.14 + random.next() * 0.14));
      const rays = Array.from({ length: 13 }, (_, i) => {
        const x = r1(-w * 0.5 + (w * 2 * i) / 12);
        return `<line x1="${vanishing}" y1="${horizon}" x2="${x}" y2="${h}" stroke="${a}" stroke-width="1.5" opacity="0.7"/>`;
      });
      const rows = Array.from({ length: 7 }, (_, i) => {
        const y = r1(horizon + (h - horizon) * ((i + 1) / 7) ** 1.8);
        return `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${c}" stroke-width="1.5" opacity="0.6"/>`;
      });
      return `<circle cx="${vanishing}" cy="${r1(horizon - sunR * 0.4)}" r="${sunR}" fill="${sun}" opacity="0.85" filter="url(#soft)"/><circle cx="${vanishing}" cy="${r1(horizon - sunR * 0.4)}" r="${r1(sunR * 0.45)}" fill="${sun}"/>${rays.join("")}${rows.join("")}`;
    }
    case "shards":
      return Array.from({ length: 9 }, (_, i) => {
        const color = [a, b, c][i % 3];
        const x = w * random.next();
        const y = h * random.next() * 0.75;
        const s = w * (0.15 + random.next() * 0.3);
        const points = [
          [x, y],
          [x + s * (random.next() - 0.2), y + s * (0.6 + random.next())],
          [x - s * (0.4 + random.next() * 0.6), y + s * random.next()],
        ]
          .map(([px, py]) => `${r1(px ?? 0)},${r1(py ?? 0)}`)
          .join(" ");
        return `<polygon points="${points}" fill="${color}" opacity="${r1(0.45 + random.next() * 0.45)}"/>`;
      }).join("");
    case "waves":
      return Array.from({ length: 7 }, (_, i) => {
        const color = [a, b, c][i % 3];
        const y0 = h * (0.25 + i * 0.07);
        const amp = h * (0.03 + random.next() * 0.04);
        const phase = random.next() * w;
        const d = Array.from({ length: 9 }, (_, k) => {
          const x = (w / 8) * k;
          const y = y0 + Math.sin((x + phase) / (w / 5)) * amp;
          return `${k === 0 ? "M" : "L"}${r1(x)},${r1(y)}`;
        }).join(" ");
        return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${r1(4 + random.next() * 8)}" stroke-linecap="round" opacity="0.8"/>`;
      }).join("");
  }
}

function frame(look: Look, w: number, h: number, body: string, overlay: string): string {
  const [d1, d2] = look.dark;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
    `<defs>`,
    `<linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${d1}"/><stop offset="1" stop-color="${d2}"/></linearGradient>`,
    `<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${r1(Math.min(w, h) * 0.06)}"/></filter>`,
    overlay.includes("url(#fade)")
      ? `<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.45" stop-color="${d2}" stop-opacity="0"/><stop offset="1" stop-color="${d2}" stop-opacity="0.95"/></linearGradient>`
      : `<linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${d2}" stop-opacity="0.9"/><stop offset="0.6" stop-color="${d2}" stop-opacity="0"/></linearGradient>`,
    `</defs>`,
    `<rect width="${w}" height="${h}" fill="url(#bg)"/>`,
    body,
    overlay,
    `</svg>`,
  ].join("");
}

/** Parte el nombre en hasta 3 renglones de ~13 caracteres. */
export function wrapTitle(name: string, max = 13): string[] {
  const lines: string[] = [];
  for (const word of name.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= max)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= 3) return lines;
  return [...lines.slice(0, 2), lines.slice(2).join(" ")];
}

const TYPE_LABEL: Record<TitleType, string> = {
  movie: "PELÍCULA",
  series: "SERIE",
  special: "ESPECIAL",
};

const POSTER_W = 400;
const POSTER_H = 600;

/**
 * Solo el arte del póster, sin textos: de acá sale el aura. El texto se rasteriza con las
 * fuentes de cada sistema, así que dejarlo afuera hace que la paleta no dependa de la máquina.
 */
export function posterArtSvg(seed: ArtSeed): string {
  const look = lookFor(seed);
  return frame(
    look,
    POSTER_W,
    POSTER_H,
    motifShapes(look, POSTER_W, POSTER_H),
    `<rect width="${POSTER_W}" height="${POSTER_H}" fill="url(#fade)"/>`,
  );
}

/** Póster 2:3 (400×600) con el nombre del título. */
export function posterSvg(seed: ArtSeed): string {
  const w = POSTER_W;
  const h = POSTER_H;
  const look = lookFor(seed);
  const lines = wrapTitle(seed.name.toUpperCase());
  const longest = Math.max(...lines.map((line) => line.length));
  const size = Math.min(52, Math.floor(330 / Math.max(6, longest * 0.62)));
  const top = h - 48 - (lines.length - 1) * size * 1.05;
  const text = lines
    .map(
      (line, i) =>
        `<text x="32" y="${r1(top + i * size * 1.05)}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="${size}" font-weight="800" letter-spacing="-1" fill="#f5f5fa">${escapeXml(line)}</text>`,
    )
    .join("");
  const label = `<text x="32" y="48" font-family="Inter, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="3" fill="#f5f5fa" opacity="0.75">${TYPE_LABEL[seed.type]}</text>`;
  return frame(
    look,
    w,
    h,
    motifShapes(look, w, h),
    `<rect width="${w}" height="${h}" fill="url(#fade)"/>${label}${text}`,
  );
}

/** Backdrop 16:9 (1280×720), sin texto, oscurecido a la izquierda para el hero. */
export function backdropSvg(seed: ArtSeed): string {
  const w = 1280;
  const h = 720;
  const look = lookFor(seed);
  return frame(
    look,
    w,
    h,
    motifShapes(look, w, h),
    `<rect width="${w}" height="${h}" fill="url(#side)"/>`,
  );
}

/** Logo cuadrado de canal: monograma sobre el gradiente de su paleta. */
const MINOR_WORDS = new Set(["de", "del", "el", "en", "la", "las", "los", "y"]);

/** Monograma de un canal: iniciales de las dos primeras palabras con peso ("Folk y Raíz" → "FR"). */
export function monogram(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word && !MINOR_WORDS.has(word.toLowerCase()))
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function channelLogoSvg(name: string, palette: readonly [string, string, string]): string {
  const initials = monogram(name);
  const [a, b, c] = palette;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">`,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>`,
    `<rect width="256" height="256" rx="56" fill="url(#g)"/>`,
    `<text x="128" y="158" text-anchor="middle" font-family="Inter, Helvetica, Arial, sans-serif" font-size="92" font-weight="800" letter-spacing="-3" fill="#07070b">${escapeXml(initials)}</text>`,
    `</svg>`,
  ].join("");
}

/** Semillas de arte de los 120 títulos del catálogo, en orden. */
export function artSeeds(): ArtSeed[] {
  return TITLE_SEEDS.map((seed) => ({
    slug: slugify(seed.name),
    name: seed.name,
    type: seed.type,
    genres: seed.genres,
  }));
}
