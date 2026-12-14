#!/usr/bin/env node
/*
 * Sonido del trailer de flow-aura: la canción editada según tempo.js (cuatro tramos, cortes en
 * tiempo fuerte con un fundido corto) y, por debajo, los efectos de cada corte, sintetizados sin
 * dependencias en los mismos compases que trailer.js.
 *
 *   node video/flow-aura-trailer/audio.mjs   → out/flow-aura-trailer.wav (48 kHz, estéreo, −14 LUFS)
 *
 * Necesita ffmpeg (decodifica la canción y mide la sonoridad).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });

await import("./tempo.js");
const { SOURCE, parts, CROSSFADE, T, DURATION } = globalThis.FLOW_AURA_TEMPO;
const BAR = T(1) - T(0);

const SR = 48000;
const END = DURATION;
const N = Math.ceil(SR * (END + 0.2));
const TAU = Math.PI * 2;

// buses
const music = { L: new Float32Array(N), R: new Float32Array(N) };
const sfx = { L: new Float32Array(N), R: new Float32Array(N) };
const bells = { L: new Float32Array(N), R: new Float32Array(N) }; // efectos tonales, reverb larga

let seed = 7;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = () => rand() * 2 - 1;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Escribe una voz: fn(tLocal, i) → muestra; pan −1..1. */
function voice(bus, start, dur, pan, fn) {
  const i0 = Math.max(0, Math.floor(start * SR));
  const i1 = Math.min(N, Math.floor((start + dur) * SR));
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = i0; i < i1; i++) {
    const v = fn((i - i0) / SR, i);
    bus.L[i] += v * gl;
    bus.R[i] += v * gr;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

// ---------------------------------------------------------------- la canción, editada
const pcm = execFileSync(
  "ffmpeg",
  ["-v", "error", "-i", join(here, SOURCE), "-f", "f32le", "-ac", "2", "-ar", String(SR), "-"],
  { maxBuffer: 1 << 30 },
);
const src = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
const srcN = src.length / 2;
// cada tramo entra y sale con un fundido de igual potencia centrado en el corte
const xf = Math.round(CROSSFADE * SR);
parts.forEach((p, k) => {
  const first = k === 0;
  const lastPart = k === parts.length - 1;
  const s0 = Math.round(p.from * SR) - (first ? 0 : xf / 2);
  const s1 = Math.round(p.to * SR) + (lastPart ? 0 : xf / 2);
  const d0 = Math.round(p.start * SR) - (first ? 0 : xf / 2);
  for (let j = 0; s0 + j < s1; j++) {
    const si = s0 + j;
    const di = d0 + j;
    if (si < 0 || si >= srcN || di < 0 || di >= N) continue;
    let g = 1;
    if (!first && j < xf) g = Math.sin((Math.PI / 2) * (j / xf));
    if (!lastPart && s1 - si <= xf) g *= Math.sin((Math.PI / 2) * ((s1 - si) / xf));
    if (first) g *= Math.min(1, j / (0.4 * SR)); // la intro entra de a poco
    music.L[di] += src[si * 2] * g;
    music.R[di] += src[si * 2 + 1] * g;
  }
});

// ---------------------------------------------------------------- efectos
function pluck(t0, m, gain = 0.07, pan = 0) {
  const f = mtof(m);
  voice(bells, t0, 0.9, pan, (t) => {
    const s = Math.sin(TAU * f * t) * 0.7 + Math.sin(TAU * f * 2 * t) * 0.2 * Math.exp(-t * 12);
    return s * env(t, 0.003, 0.18) * gain;
  });
}

/** Ruido filtrado (pasabanda) con el centro barriendo de f0 a f1: silbido, viento. */
function sweep(t0, dur, f0, f1, gain, pan = 0, shape = (k) => Math.sin(Math.PI * k)) {
  let z1 = 0;
  let z2 = 0;
  const q = 2.2;
  voice(sfx, t0, dur, pan, (t) => {
    const k = t / dur;
    const fc = f0 * Math.pow(f1 / f0, k);
    const w = (TAU * fc) / SR;
    const alpha = Math.sin(w) / (2 * q);
    const b0 = alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * Math.cos(w);
    const a2 = 1 - alpha;
    const x = noise();
    // forma directa transpuesta II
    const y = (b0 / a0) * x + z1;
    z1 = (-a1 / a0) * y + z2;
    z2 = (-b0 / a0) * x - (a2 / a0) * y;
    return y * shape(k) * gain;
  });
}
function whoosh(t0, dur = 0.5, gain = 0.25, up = true, pan = 0) {
  sweep(t0, dur, up ? 300 : 3500, up ? 3500 : 300, gain, pan, (k) =>
    Math.pow(Math.sin(Math.PI * k), 1.5),
  );
}
function riser(t0, dur, gain = 0.2) {
  sweep(t0, dur, 400, 7000, gain, 0, (k) => Math.pow(k, 2.2));
  voice(sfx, t0, dur, 0, (t) => {
    const k = t / dur;
    const f = 220 * Math.pow(4, k);
    return Math.sin(TAU * f * t * (1 + k)) * Math.pow(k, 3) * gain * 0.12;
  });
}
function impact(t0, gain = 0.5) {
  voice(sfx, t0, 1.6, 0, (t) => {
    const ph = 38 * t + (60 / 9) * (1 - Math.exp(-t * 9));
    return Math.sin(TAU * ph) * Math.exp(-t * 2.4) * gain;
  });
  let lp = 0;
  voice(sfx, t0, 0.6, 0, (t) => {
    lp += 0.12 * (noise() - lp);
    return lp * Math.exp(-t * 7) * gain * 0.9;
  });
}
function blip(t0, f, gain = 0.08, pan = 0, decay = 30) {
  voice(sfx, t0, 0.25, pan, (t) => Math.sin(TAU * f * t) * env(t, 0.002, 1 / decay) * gain);
}
function glide(t0, dur, f0, f1, gain = 0.06, pan = 0) {
  voice(sfx, t0, dur, pan, (t) => {
    const k = t / dur;
    const ph = f0 * t + ((f1 - f0) * t * k) / 2;
    return Math.sin(TAU * ph) * Math.sin(Math.PI * k) * gain;
  });
}
function shimmer(t0, dur, gain = 0.03, base = 2400) {
  const count = Math.floor(dur * 40);
  for (let i = 0; i < count; i++) {
    const t = t0 + rand() * dur;
    voice(
      bells,
      t,
      0.3,
      rand() * 1.6 - 0.8,
      (x) =>
        Math.sin(TAU * (base + rand() * 0) * (1 + Math.floor(rand() * 4) * 0.25) * x) *
        env(x, 0.002, 0.06) *
        gain,
    );
  }
}
function pop(t0, f = 880, gain = 0.12, pan = 0) {
  voice(sfx, t0, 0.2, pan, (t) => {
    const fr = f * (1 + 1.5 * Math.exp(-t * 60));
    return Math.sin(TAU * fr * t) * env(t, 0.001, 0.05) * gain;
  });
  voice(sfx, t0, 0.15, pan, (t) => Math.sin(TAU * 140 * t) * Math.exp(-t * 35) * gain * 0.8);
}

// ---------------------------------------------------------------- efectos de cada corte
// Por debajo de la canción: marcan los movimientos y tapan los cortes de la edición (20, 24).
// 0–2 · el punto cae, los discos se abren, los rieles
glide(0.1, T(0, 2) - 0.1, 1900, 520, 0.03);
impact(T(0, 2), 0.3);
shimmer(T(0, 2), 0.8, 0.014, 2600);
whoosh(T(1) - 0.2, 0.9, 0.18, true);
sweep(T(1), 1.6, 5000, 9000, 0.04, 0, (k) => Math.sin(Math.PI * k));
// 2–12 · llegan los equipos
whoosh(T(2) - 0.1, 1.0, 0.2, true);
impact(T(2) + 0.6, 0.14);
whoosh(T(4) - 0.1, 0.6, 0.16, false, -0.5);
whoosh(T(4, 1) - 0.05, 0.9, 0.18, true, 0.6);
glide(T(4, 1), 0.8, 500, 1500, 0.02, 0.5);
for (const bar of [6, 8, 10]) {
  whoosh(T(bar) - 0.2, 0.7, 0.18, true, bar % 4 ? -0.3 : 0.3);
  blip(T(bar) + 0.55, 1760, 0.03, 0, 20);
}
pop(T(6, 2) + 0.5, 988, 0.05, 0.4);
// el celu se lanza a cámara y entra el drop 1
whoosh(T(12) - 0.5, 0.55, 0.22, true);
impact(T(12), 0.32);
shimmer(T(12), 0.7, 0.014, 3000);
// un whoosh por cada equipo que entra
for (let bar = 13; bar < 20; bar++)
  whoosh(T(bar) - 0.12, 0.55, 0.13, bar % 2 === 0, bar % 2 ? 0.5 : -0.5);
// pausa: corte de la canción tapado, gestos (planeos que siguen la mano), voz y señas
whoosh(T(20) - 0.35, 1.1, 0.2, false);
impact(T(20), 0.16);
for (let i = 0; i < 5; i++)
  glide(T(20, 2) + i * 0.6, 0.55, 400 + i * 40, 900 + i * 60, 0.018, Math.sin(i * 2.4) * 0.6);
whoosh(T(22) - 0.1, 0.6, 0.13, true, 0.5);
for (let i = 0; i < 8; i++) blip(T(22, 1) + i * 0.09, 600 + ((i * 7) % 5) * 140, 0.016, 0, 40);
whoosh(T(23) - 0.1, 0.6, 0.13, true, -0.5);
shimmer(T(23, 1), 0.6, 0.01, 3200);
// subida (otro corte) y drop 2
whoosh(T(24) - 0.3, 0.9, 0.16, true);
riser(T(24, 2), T(26) - T(24, 2), 0.14);
impact(T(26), 0.34);
shimmer(T(26), 0.8, 0.016, 3000);
// Aura Flow: el lápiz dibuja y adivinan
for (const b of [2, 4, 6])
  sweep(T(26, b), 0.5, 1800, 4200, 0.025, 0, (k) => 0.5 + 0.5 * Math.sin(k * 30));
[1175, 1480, 1760].forEach((f, i) => blip(T(28) + i * 0.09, f, 0.05, (i - 1) * 0.4, 18));
pop(T(28) + 0.3, 1318, 0.06);
for (let bar = 29; bar < 34; bar++)
  whoosh(T(bar) - 0.12, 0.55, 0.13, bar % 2 === 0, bar % 2 ? 0.5 : -0.5);
pop(T(30, 2), 880, 0.05, -0.3);
[0, 2, 3].forEach((b, i) => pop(T(33, b) + 0.05, [988, 1175, 1318][i], 0.045, 0.4));
// salida: los equipos orbitan y se van a un punto
whoosh(T(34), 1.4, 0.2, false);
sweep(T(34), 2 * BAR, 6000, 900, 0.05, 0, (k) => Math.sin(Math.PI * k));
// el logo: grilla, lápiz y peso cuando vuelve la canción (38)
for (let i = 0; i < 10; i++)
  blip(T(36) + i * 0.05, 2400 + i * 120, 0.01, (i % 2 ? 1 : -1) * 0.4, 90);
sweep(T(36) + 0.7, T(38) - T(36) - 0.7, 3500, 5500, 0.02, 0, (k) => 0.6 + 0.4 * Math.sin(k * 60));
[62, 66, 69, 74, 78, 81, 86].forEach((m, i) =>
  pluck(T(37) + i * 0.2, m, 0.035, (i % 2 ? 1 : -1) * 0.3),
);
riser(T(38) - 0.9, 0.9, 0.12);
impact(T(38), 0.36);
shimmer(T(38), 1.0, 0.016, 2800);
sweep(T(38) + 0.9, 0.6, 3000, 9000, 0.03, 0, (k) => Math.sin(Math.PI * k));

// ---------------------------------------------------------------- reverb (Schroeder) para campanas y efectos
function reverb(src, mix, size = 1) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.floor(d * size * (SR / 44100)));
  const aps = [225, 556].map((d) => Math.floor(d * (SR / 44100)));
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  for (const [ch, out, off] of [
    [src.L, outL, 0],
    [src.R, outR, 23],
  ]) {
    const acc = new Float32Array(N);
    for (const d0 of combs) {
      const d = d0 + off;
      const buf = new Float32Array(d);
      let idx = 0;
      let lp = 0;
      for (let i = 0; i < N; i++) {
        const y = buf[idx];
        lp = y * 0.6 + lp * 0.4;
        buf[idx] = ch[i] + lp * 0.84;
        idx = (idx + 1) % d;
        acc[i] += y;
      }
    }
    for (const d of aps) {
      const buf = new Float32Array(d);
      let idx = 0;
      for (let i = 0; i < N; i++) {
        const b = buf[idx];
        const y = -acc[i] + b;
        buf[idx] = acc[i] + b * 0.5;
        idx = (idx + 1) % d;
        acc[i] = y;
      }
    }
    for (let i = 0; i < N; i++) out[i] = acc[i] * mix * 0.25;
  }
  return { L: outL, R: outR };
}
const bellVerb = reverb(bells, 0.55, 1.15);
const sfxVerb = reverb(sfx, 0.3, 0.9);

// ---------------------------------------------------------------- mezcla
const L = new Float32Array(N);
const Rr = new Float32Array(N);
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fadeOut = t > END - 0.3 ? Math.max(0, 1 - (t - (END - 0.3)) / 0.3) : 1;
  const m = 0.9; // la canción
  const s = 1.0; // efectos
  L[i] = (music.L[i] * m + bells.L[i] + bellVerb.L[i] + (sfx.L[i] + sfxVerb.L[i]) * s) * fadeOut;
  Rr[i] = (music.R[i] * m + bells.R[i] + bellVerb.R[i] + (sfx.R[i] + sfxVerb.R[i]) * s) * fadeOut;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i]));
}
const norm = 0.89 / peak;

function writeWav(file, l, r) {
  const n = l.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(clamp(l[i] * norm, -1, 1) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(clamp(r[i] * norm, -1, 1) * 32767), 46 + i * 4);
  }
  writeFileSync(file, buf);
}
const raw = join(out, "flow-aura-trailer.raw.wav");
writeWav(raw, L, Rr);
// sonoridad de redes: −14 LUFS y pico real −1,5 dBTP, en dos pasadas (lineal, sin bombeo)
const target = "I=-14:TP=-1.5:LRA=11";
const probe = spawnSync(
  "ffmpeg",
  [
    "-hide_banner",
    "-nostats",
    "-i",
    raw,
    "-af",
    `loudnorm=${target}:print_format=json`,
    "-f",
    "null",
    "-",
  ],
  { encoding: "utf8" },
).stderr;
const m = JSON.parse(probe.slice(probe.lastIndexOf("{"), probe.lastIndexOf("}") + 1));
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-y",
  "-i",
  raw,
  "-af",
  `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
  "-ar",
  String(SR),
  join(out, "flow-aura-trailer.wav"),
]);
console.log(join(out, "flow-aura-trailer.wav"));
