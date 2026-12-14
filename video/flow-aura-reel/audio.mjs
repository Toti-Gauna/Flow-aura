#!/usr/bin/env node
/*
 * Banda sonora del reel de flow-aura, sintetizada sin dependencias: música (pad, bajo,
 * campana con la melodía y batería suave a 120 BPM) y, por debajo, los efectos que marcan
 * cada movimiento de la película. Los tiempos son los de film.js / STORYBOARD.md.
 *
 *   node video/flow-aura-reel/audio.mjs   → out/flow-aura-reel.wav (48 kHz, estéreo, −14 LUFS)
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });

const SR = 48000;
const DUR = 31.5;
const N = Math.ceil(SR * DUR);
const TAU = Math.PI * 2;

// buses
const music = { L: new Float32Array(N), R: new Float32Array(N) };
const sfx = { L: new Float32Array(N), R: new Float32Array(N) };
const bells = { L: new Float32Array(N), R: new Float32Array(N) }; // van con reverb larga
const duck = new Float32Array(N).fill(1); // sidechain del bombo

let seed = 7;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = () => rand() * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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
const adsr = (t, dur, a, r) => (t < a ? t / a : t > dur - r ? Math.max(0, (dur - t) / r) : 1);

// ---------------------------------------------------------------- armonía
// Re mayor soñador: Dmaj9 · Bm9 · Gmaj9 · A(sus). MIDI.
const CH = {
  D: [50, 57, 61, 64, 66],
  Bm: [47, 54, 57, 61, 62],
  G: [43, 50, 54, 57, 59],
  Asus: [45, 52, 55, 59, 62],
  A: [45, 52, 57, 61, 64],
  Dend: [38, 50, 57, 61, 64, 66, 69],
};
const ROOT = { D: 38, Bm: 35, G: 31, Asus: 33, A: 33, Dend: 38 };
const SCHEDULE = [
  [0, 2, "D"],
  [2, 4, "Bm"],
  [4, 6, "G"],
  [6, 8, "A"],
  [8, 10, "D"],
  [10, 12, "Bm"],
  [12, 14, "G"],
  [14, 16, "A"],
  [16, 18, "D"],
  [18, 20, "Bm"],
  [20, 22, "G"],
  [22, 24, "A"],
  [24, 26, "Bm"],
  [26, 29, "Asus"],
  [29, 31.5, "Dend"],
];

// pad: tres dientes de sierra desafinados por nota, filtrados (cutoff según el tramo)
function cutoffAt(t) {
  if (t < 3) return 500;
  if (t < 9) return 900;
  if (t < 17) return 1300;
  if (t < 24) return 2200;
  if (t < 29) return 800;
  return 1800;
}
for (const [a, b, name] of SCHEDULE) {
  const notes = CH[name];
  const start = a - 0.15;
  const dur = b - a + 0.9;
  notes.forEach((m, k) => {
    const f = mtof(m);
    const det = [0.9965, 1, 1.0035];
    const ph = det.map(() => rand());
    const pan = (k / (notes.length - 1)) * 1.2 - 0.6;
    let lp1 = 0;
    let lp2 = 0;
    voice(music, start, dur, pan, (t) => {
      const tt = start + t;
      let v = 0;
      for (let j = 0; j < 3; j++) {
        const p = (ph[j] + f * det[j] * t) % 1;
        v += 2 * p - 1;
      }
      const c = cutoffAt(tt) * (1 + 0.15 * Math.sin(TAU * 0.25 * tt));
      const g = 1 - Math.exp((-TAU * c) / SR);
      lp1 += g * (v - lp1);
      lp2 += g * (lp1 - lp2);
      const e = adsr(t, dur, 0.5, 0.9);
      const level = tt < 1 ? 0.6 : tt >= 24 && tt < 29 ? 0.8 : 1;
      return lp2 * e * 0.028 * level;
    });
  });
}

// bajo: notas largas desde los 8 s; corcheas con sidechain en el tramo claro
for (const [a, b, name] of SCHEDULE) {
  if (a < 8 || (a >= 24 && a < 29)) continue;
  const f = mtof(ROOT[name]);
  if (a >= 16 && a < 24) {
    for (let t = a; t < b - 0.01; t += 0.25) {
      const octave = Math.round((t - a) / 0.25) % 4 === 2 ? 2 : 1;
      voice(music, t, 0.24, 0, (x) => {
        const s = Math.sin(TAU * f * octave * x) + 0.25 * Math.sin(TAU * f * 2 * octave * x);
        return s * adsr(x, 0.24, 0.005, 0.08) * 0.16;
      });
    }
  } else {
    const dur = b - a + 0.3;
    voice(music, a, dur, 0, (x) => {
      const s =
        Math.sin(TAU * f * x) + 0.18 * Math.sin(TAU * f * 2 * x) + 0.06 * Math.sin(TAU * f * 3 * x);
      return s * adsr(x, dur, 0.04, 0.4) * 0.17;
    });
  }
}

// ---------------------------------------------------------------- melodía (campana FM)
function bell(t0, m, dur = 1.2, gain = 0.1, pan = 0) {
  const f = mtof(m);
  voice(bells, t0, dur + 1.5, pan, (t) => {
    const idx = 2.2 * Math.exp(-t * 4);
    const mod = Math.sin(TAU * f * 3.5 * t) * idx;
    const car = Math.sin(TAU * f * t + mod) + 0.3 * Math.sin(TAU * f * 2 * t);
    return car * env(t, 0.004, 0.55 + dur * 0.35) * gain;
  });
}
function pluck(t0, m, gain = 0.07, pan = 0) {
  const f = mtof(m);
  voice(bells, t0, 0.9, pan, (t) => {
    const s = Math.sin(TAU * f * t) * 0.7 + Math.sin(TAU * f * 2 * t) * 0.2 * Math.exp(-t * 12);
    return s * env(t, 0.003, 0.18) * gain;
  });
}
const MELODY = [
  // introducción: pocas notas, mucho aire
  [1.0, 78, 1.0],
  [1.5, 81, 0.5],
  [2.0, 83, 1.5],
  [3.0, 81, 0.5],
  [3.5, 78, 0.5],
  [4.0, 76, 1.0],
  [5.0, 78, 0.5],
  [5.5, 81, 0.5],
  [6.0, 85, 1.0],
  [7.0, 83, 0.5],
  [7.5, 81, 0.5],
  // tema
  [8.0, 78, 0.5],
  [8.5, 81, 0.5],
  [9.0, 85, 0.5],
  [9.5, 83, 0.5],
  [10.0, 81, 0.5],
  [10.5, 78, 0.5],
  [11.0, 74, 0.5],
  [11.5, 76, 0.5],
  [12.0, 78, 0.5],
  [12.5, 79, 0.5],
  [13.0, 81, 0.5],
  [13.5, 83, 0.5],
  [14.0, 85, 0.5],
  [14.5, 83, 0.5],
  [15.0, 81, 0.5],
  [15.5, 76, 0.5],
  // tramo claro: el tema arriba con una voz en terceras
  [16.0, 78, 0.5],
  [16.5, 81, 0.5],
  [17.0, 85, 0.5],
  [17.5, 83, 0.5],
  [18.0, 81, 0.5],
  [18.5, 78, 0.5],
  [19.0, 74, 0.5],
  [19.5, 76, 0.5],
  [20.0, 78, 0.5],
  [20.5, 79, 0.5],
  [21.0, 81, 0.5],
  [21.5, 83, 0.5],
  [22.0, 85, 0.5],
  [22.5, 88, 0.5],
  [23.0, 86, 0.5],
  [23.5, 85, 0.5],
  // respiro y vuelta a casa
  [24.0, 83, 1.5],
  [25.0, 81, 1.0],
  [26.0, 85, 1.5],
  [27.0, 83, 0.5],
  [27.5, 81, 0.5],
  [28.0, 79, 0.5],
  [28.5, 81, 0.5],
  [29.0, 86, 2.0],
  [29.0, 81, 2.0],
];
MELODY.forEach(([t, m, d], i) => {
  const pan = Math.sin(i * 1.3) * 0.35;
  bell(t, m, d, t >= 16 && t < 24 ? 0.085 : 0.1, pan);
  if (t >= 16 && t < 24) bell(t, m - 4 + (m % 2 ? 1 : 0), d, 0.04, -pan);
});
// arpegio que sube mientras el lápiz dibuja el logo
[57, 61, 64, 69, 73, 76, 81].forEach((m, i) =>
  pluck(27.75 + i * 0.17, m, 0.05, (i % 2 ? 1 : -1) * 0.3),
);

// ---------------------------------------------------------------- batería
function kick(t0, gain = 0.5) {
  voice(music, t0, 0.45, 0, (t) => {
    const f = 45 + 90 * Math.exp(-t * 28);
    const ph = 45 * t + (90 / 28) * (1 - Math.exp(-t * 28));
    return Math.sin(TAU * ph) * Math.exp(-t * 7) * gain * (1 + 0 * f);
  });
  const i0 = Math.floor(t0 * SR);
  for (let i = 0; i < SR * 0.3 && i0 + i < N; i++) {
    duck[i0 + i] = Math.min(duck[i0 + i], 1 - 0.55 * Math.exp(-i / (SR * 0.09)));
  }
}
function hat(t0, gain = 0.05, pan = 0.25) {
  let hp = 0;
  let prev = 0;
  voice(music, t0, 0.06, pan, (t) => {
    const n = noise();
    hp = 0.96 * (hp + n - prev);
    prev = n;
    return hp * Math.exp(-t * 70) * gain;
  });
}
function clap(t0, gain = 0.12) {
  let bp = 0;
  let lp = 0;
  voice(music, t0, 0.22, 0, (t) => {
    const burst = t < 0.03 ? (Math.floor(t / 0.01) % 2 ? 0.6 : 1) : 1;
    const n = noise() * burst;
    lp += 0.35 * (n - lp);
    bp = n - lp;
    return (bp * Math.exp(-t * 18) + Math.sin(TAU * 190 * t) * Math.exp(-t * 30) * 0.3) * gain;
  });
}
for (let t = 9; t < 16; t += 1) kick(t, 0.38);
for (let t = 9.5; t < 16; t += 1) hat(t, 0.035);
// redoble que sube hasta el tramo claro
for (let i = 0; i < 16; i++) clap(16 + i * 0.0625, 0.02 + (i / 16) * 0.09);
for (let t = 17; t < 24; t += 0.5) kick(t, 0.45);
for (let t = 17.5; t < 24; t += 1) clap(t, 0.11);
for (let t = 17; t < 24; t += 0.25)
  if (Math.round(t * 4) % 2) hat(t, 0.04, Math.round(t * 4) % 4 === 1 ? 0.3 : -0.3);
kick(29, 0.6);

// sidechain sobre la música (pad y bajo respiran con el bombo)
for (let i = 0; i < N; i++) {
  music.L[i] *= duck[i] < 1 ? 0.45 + 0.55 * duck[i] : 1;
  music.R[i] *= duck[i] < 1 ? 0.45 + 0.55 * duck[i] : 1;
}

// ---------------------------------------------------------------- efectos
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

// 0–3 · el punto cae, los discos se abren
glide(0.15, 0.85, 1900, 520, 0.035);
impact(1.0, 0.42);
shimmer(1.0, 0.8, 0.018, 2600);
sweep(2.55, 0.45, 600, 6000, 0.16, 0, (k) => k * k);
// 3–5 · rieles de luz
impact(3.0, 0.25);
whoosh(3.0, 0.9, 0.2, true);
sweep(3.1, 1.4, 5000, 9000, 0.05, 0, (k) => Math.sin(Math.PI * k));
whoosh(4.5, 0.5, 0.18, false);
// 5–9 · anillo y estrella
blip(5.0, 1318, 0.07);
for (let k = 0; k < 4; k++) blip(5.25 + k * 0.12, 2637, 0.025, k % 2 ? 0.5 : -0.5, 50);
whoosh(6.8, 0.4, 0.18, true);
blip(7.0, 1760, 0.06, 0, 18);
riser(8.2, 0.8, 0.22);
// 9–13 · «AURA» y la tarjeta
impact(9.0, 0.45);
for (let i = 0; i < 26; i++)
  blip(9.0 + rand() * 0.7, 3000 + rand() * 3000, 0.012, rand() * 1.6 - 0.8, 80);
sweep(9.85, 0.75, 2000, 8000, 0.05, 0, (k) => Math.sin(Math.PI * k));
shimmer(11.0, 0.6, 0.02, 3000);
pop(11.95, 1046, 0.08);
whoosh(12.15, 0.45, 0.14, true);
whoosh(12.55, 0.45, 0.2, false, -0.6);
// 13–17 · puntos y saltos
[0, 1, 2, 3, 4].forEach((i) =>
  blip(13.0 + i * 0.08, [1175, 1318, 1480, 1760, 1976][i], 0.05, (i - 2) * 0.3, 40),
);
[0, 1, 2, 3].forEach((i) => {
  glide(13.5 + i * 0.5, 0.45, 600 + i * 90, 1200 + i * 150, 0.03, (i - 1.5) * 0.3);
  pop(14.0 + i * 0.5, [880, 988, 1175, 1318][i], 0.07, (i - 1) * 0.3);
});
[0, 1, 2, 3, 4].forEach((i) =>
  glide(15.55 + i * 0.06, 0.45, 300, 900 + i * 120, 0.02, (i - 2) * 0.35),
);
riser(16.25, 0.75, 0.2);
impact(17.1, 0.35);
// 17–24 · píldoras e hilos
[17.25, 18.85, 20.45, 22.05].forEach((t, i) => {
  pop(t, [880, 988, 1108, 1318][i], 0.11, i % 2 ? 0.3 : -0.3);
  shimmer(t + 0.15, 0.3, 0.012, 3500);
  if (i > 0)
    sweep(t - 0.75, 0.75, 1200, 4000, 0.05, i % 2 ? -0.4 : 0.4, (k) => Math.sin(Math.PI * k));
});
whoosh(23.5, 0.6, 0.22, false);
// 24–27 · «Todo conectado.»
sweep(24.05, 0.45, 2500, 5000, 0.05, -0.5, (k) => Math.sin(Math.PI * k));
glide(24.4, 0.9, 330, 990, 0.04);
blip(25.3, 1760, 0.06, 0, 12);
shimmer(25.3, 0.6, 0.012, 3200);
whoosh(26.3, 0.6, 0.2, false, 0.6);
// 27–31 · grilla, lápiz y logo
for (let i = 0; i < 10; i++)
  blip(27.0 + i * 0.05, 2400 + i * 120, 0.012, (i % 2 ? 1 : -1) * 0.4, 90);
sweep(27.75, 1.25, 3500, 5500, 0.025, 0, (k) => 0.6 + 0.4 * Math.sin(k * 40));
riser(28.2, 0.8, 0.18);
impact(29.0, 0.55);
shimmer(29.0, 1.0, 0.018, 2800);
sweep(30.0, 0.6, 3000, 9000, 0.04, 0, (k) => Math.sin(Math.PI * k));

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
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fadeOut = t > 30.6 ? Math.max(0, 1 - (t - 30.6) / 0.9) : 1;
  const fadeIn = Math.min(1, t / 0.05);
  const m = 1.0;
  const s = 0.8; // efectos por debajo de la música
  L[i] =
    (music.L[i] * m + bells.L[i] + bellVerb.L[i] + (sfx.L[i] + sfxVerb.L[i]) * s) *
    fadeOut *
    fadeIn;
  Rr[i] =
    (music.R[i] * m + bells.R[i] + bellVerb.R[i] + (sfx.R[i] + sfxVerb.R[i]) * s) *
    fadeOut *
    fadeIn;
}
// saturación suave y pico a −1 dBFS
let peak = 0;
for (let i = 0; i < N; i++) {
  L[i] = Math.tanh(L[i] * 1.2);
  Rr[i] = Math.tanh(Rr[i] * 1.2);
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
const raw = join(out, "flow-aura-reel.raw.wav");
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
  join(out, "flow-aura-reel.wav"),
]);
console.log(join(out, "flow-aura-reel.wav"));
