#!/usr/bin/env node
/**
 * Música y efectos PROVISORIOS de los tráilers, sintetizados en JavaScript puro (sin
 * dependencias ni muestras): escribe WAV de 44,1 kHz en public/audio/.
 *
 *   node tools/musica.mjs
 *
 * - Una pista por tráiler, armada con las secciones de src/estructura.json (intro, verso,
 *   corte, coro, suave, final) a 120 BPM, para que los cortes caigan en el pulso.
 * - Los efectos de la interfaz (tick, select, open, success, coin, whoosh, intro) salen de
 *   las recetas de la app (lib/sound/recipes.ts), así suenan igual que en la app. Golpe,
 *   brillo y subida son propios del tráiler.
 *
 * La música final se hace aparte (ver docs/trailer/suno.md); esta sirve para montar.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_APP = resolve(AQUI, "../../../..");
const SALIDA = resolve(AQUI, "../public/audio");
const estructura = JSON.parse(readFileSync(resolve(AQUI, "../src/estructura.json"), "utf8"));

const SR = 44100;
const BPM = estructura.bpm;
const PULSO = 60 / BPM;
const COMPAS = PULSO * estructura.pulsosPorCompas;

/* ------------------------------------------------------------------ utilidades */

/** Ruido determinístico (siempre el mismo WAV para la misma estructura). */
function semilla(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const azar = semilla(20261214);
const ruido = () => azar() * 2 - 1;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

class Pista {
  constructor(segundos) {
    this.n = Math.ceil(segundos * SR);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
  }
  poner(i, v, pan = 0) {
    if (i < 0 || i >= this.n) return;
    this.L[i] += v * Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    this.R[i] += v * Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
  }
  sumar(otra, gL = 1, gR = gL) {
    for (let i = 0; i < this.n; i++) {
      this.L[i] += otra.L[i] * gL;
      this.R[i] += otra.R[i] * gR;
    }
  }
}

/** Filtro biquad (RBJ). `tipo`: lp, hp, bp. */
class Biquad {
  constructor() {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.poner("lp", 1000, 0.707);
  }
  poner(tipo, f, q) {
    f = Math.min(Math.max(f, 20), SR * 0.45);
    const w = (2 * Math.PI * f) / SR;
    const c = Math.cos(w);
    const a = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (tipo === "lp") [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
    else if (tipo === "hp") [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
    else [b0, b1, b2] = [a, 0, -a];
    const a0 = 1 + a;
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * c) / a0;
    this.a2 = (1 - a) / a0;
  }
  paso(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** Diente de sierra con polyBLEP (menos aliasing). */
function sierra(fase, dt) {
  let v = 2 * fase - 1;
  if (fase < dt) {
    const t = fase / dt;
    v -= t + t - t * t - 1;
  } else if (fase > 1 - dt) {
    const t = (fase - 1) / dt;
    v -= t * t + t + t + 1;
  }
  return v;
}

/* ------------------------------------------------------------------ instrumentos */

function bombo(p, t0, g = 1, duck) {
  const i0 = Math.round(t0 * SR);
  let fase = 0;
  for (let k = 0; k < 0.42 * SR; k++) {
    const t = k / SR;
    const f = 46 + 110 * Math.exp(-t / 0.028);
    fase += (2 * Math.PI * f) / SR;
    const v = Math.sin(fase) * Math.exp(-t / 0.17) + ruido() * Math.exp(-t / 0.0025) * 0.25;
    p.poner(i0 + k, v * g * 0.95);
  }
  if (duck) {
    for (let k = 0; k < 0.4 * SR; k++) {
      const i = i0 + k;
      if (i < duck.length) duck[i] = Math.max(duck[i], Math.exp(-k / SR / 0.1));
    }
  }
}

function palmas(p, t0, g = 1) {
  const i0 = Math.round(t0 * SR);
  const bp = new Biquad();
  bp.poner("bp", 1350, 0.9);
  let fase = 0;
  for (let k = 0; k < 0.32 * SR; k++) {
    const t = k / SR;
    // Tres golpecitos y la cola.
    const env = t < 0.024 ? Math.exp(-((t % 0.008) / 0.0025)) : Math.exp(-(t - 0.024) / 0.075);
    fase += (2 * Math.PI * 190) / SR;
    const v = bp.paso(ruido()) * env * 1.6 + Math.sin(fase) * Math.exp(-t / 0.04) * 0.25;
    p.poner(i0 + k, v * g * 0.6, 0.05);
  }
}

function platillo(p, t0, g = 1, abierto = false, pan = 0.2) {
  const i0 = Math.round(t0 * SR);
  const hp = new Biquad();
  hp.poner("hp", 7200, 0.7);
  const dur = abierto ? 0.22 : 0.045;
  for (let k = 0; k < dur * 4 * SR; k++) {
    const t = k / SR;
    p.poner(i0 + k, hp.paso(ruido()) * Math.exp(-t / dur) * g * 0.32, pan);
  }
}

function crash(p, t0, g = 1) {
  const i0 = Math.round(t0 * SR);
  const hpL = new Biquad();
  const hpR = new Biquad();
  hpL.poner("hp", 3800, 0.6);
  hpR.poner("hp", 4200, 0.6);
  for (let k = 0; k < 2.4 * SR; k++) {
    const t = k / SR;
    const env = Math.exp(-t / 0.7) * g * 0.22;
    p.L[i0 + k] !== undefined && (p.L[i0 + k] += hpL.paso(ruido()) * env);
    p.R[i0 + k] !== undefined && (p.R[i0 + k] += hpR.paso(ruido()) * env);
  }
}

function golpeGrave(p, t0, g = 1) {
  const i0 = Math.round(t0 * SR);
  let fase = 0;
  for (let k = 0; k < 1.6 * SR; k++) {
    const t = k / SR;
    const f = 32 + 70 * Math.exp(-t / 0.08);
    fase += (2 * Math.PI * f) / SR;
    p.poner(i0 + k, Math.sin(fase) * Math.exp(-t / 0.45) * g * 0.9);
  }
}

function subida(p, t0, dur, g = 1) {
  const i0 = Math.round(t0 * SR);
  const bp = new Biquad();
  for (let k = 0; k < dur * SR; k++) {
    const t = k / SR;
    const x = t / dur;
    if (k % 32 === 0) bp.poner("bp", 300 * 20 ** x, 1.1);
    p.poner(i0 + k, bp.paso(ruido()) * x * x * g * 0.9, Math.sin(x * 9) * 0.4);
  }
}

function bajo(p, t0, dur, midi, g = 1) {
  const i0 = Math.round(t0 * SR);
  const f = hz(midi);
  const lp = new Biquad();
  let fs = 0;
  let fq = 0;
  const total = dur + 0.03;
  for (let k = 0; k < total * SR; k++) {
    const t = k / SR;
    if (k % 16 === 0) lp.poner("lp", 160 + 1100 * Math.exp(-t / 0.07), 1.1);
    fs = (fs + f / SR) % 1;
    fq = (fq + f / SR) % 1;
    const env = Math.min(1, t / 0.004) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.03) : 1);
    const v = lp.paso(sierra(fs, f / SR) * 0.7) + Math.sin(2 * Math.PI * fq) * 0.55;
    p.poner(i0 + k, v * env * g * 0.55);
  }
}

/** Colchón: tres sierras desafinadas por nota, filtro que se abre con `corte(t)`. */
function colchon(p, t0, dur, notas, g = 1, corte = () => 1800) {
  const i0 = Math.round(t0 * SR);
  const rel = 0.5;
  const voces = [];
  notas.forEach((m, n) => {
    for (const d of [-0.11, 0, 0.12]) voces.push({ f: hz(m + d), fase: azar(), pan: (n - (notas.length - 1) / 2) * 0.5 + d * 2 });
  });
  const lpL = new Biquad();
  const lpR = new Biquad();
  for (let k = 0; k < (dur + rel) * SR; k++) {
    const t = k / SR;
    if (k % 64 === 0) {
      const c = corte(t0 + t);
      lpL.poner("lp", c, 0.8);
      lpR.poner("lp", c * 1.04, 0.8);
    }
    let l = 0;
    let r = 0;
    for (const v of voces) {
      v.fase = (v.fase + v.f / SR) % 1;
      const s = sierra(v.fase, v.f / SR);
      l += s * (1 - v.pan) * 0.5;
      r += s * (1 + v.pan) * 0.5;
    }
    const env = Math.min(1, t / 0.25) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1);
    const a = (env * g * 0.11) / Math.sqrt(notas.length);
    if (i0 + k < p.n) {
      p.L[i0 + k] += lpL.paso(l) * a;
      p.R[i0 + k] += lpR.paso(r) * a;
    }
  }
}

function pulsado(p, t0, midi, g = 1, brillo = 1, pan = 0) {
  const i0 = Math.round(t0 * SR);
  const f = hz(midi);
  const lp = new Biquad();
  let fa = azar();
  let fb = azar();
  for (let k = 0; k < 0.5 * SR; k++) {
    const t = k / SR;
    if (k % 16 === 0) lp.poner("lp", 380 + brillo * 4200 * Math.exp(-t / 0.08), 1.4);
    fa = (fa + f / SR) % 1;
    fb = (fb + (f * 1.006) / SR) % 1;
    const s = sierra(fa, f / SR) * 0.6 + (fb < 0.5 ? 0.4 : -0.4);
    p.poner(i0 + k, lp.paso(s) * Math.exp(-t / 0.2) * Math.min(1, t / 0.002) * g * 0.32, pan);
  }
}

function campana(p, t0, midi, g = 1, pan = 0) {
  const i0 = Math.round(t0 * SR);
  const f = hz(midi);
  for (let k = 0; k < 1.4 * SR; k++) {
    const t = k / SR;
    const mod = Math.sin(2 * Math.PI * f * 3.5 * t) * 1.2 * Math.exp(-t / 0.25);
    const v = Math.sin(2 * Math.PI * f * t + mod) * Math.exp(-t / 0.55) + Math.sin(2 * Math.PI * f * 2 * t) * 0.2 * Math.exp(-t / 0.2);
    p.poner(i0 + k, v * Math.min(1, t / 0.002) * g * 0.22, pan);
  }
}

/* ------------------------------------------------------------------ efectos de bus */

/** Reverb tipo Schroeder/Freeverb: combs en paralelo + allpass en serie, por canal. */
function reverb(entrada, sala = 0.84, amort = 0.3, extra = 23) {
  const salida = new Pista(entrada.n / SR);
  const combs = [1116, 1188, 1277, 1356, 1422, 1491];
  const alls = [556, 441, 341];
  for (const [canal, desv] of [
    ["L", 0],
    ["R", extra],
  ]) {
    const x = entrada[canal];
    const y = salida[canal];
    for (const largo0 of combs) {
      const largo = largo0 + desv;
      const buf = new Float32Array(largo);
      let idx = 0;
      let filt = 0;
      for (let i = 0; i < x.length; i++) {
        const o = buf[idx];
        filt = o * (1 - amort) + filt * amort;
        buf[idx] = x[i] + filt * sala;
        idx = (idx + 1) % largo;
        y[i] += o / combs.length;
      }
    }
    for (const largo0 of alls) {
      const largo = largo0 + desv;
      const buf = new Float32Array(largo);
      let idx = 0;
      for (let i = 0; i < y.length; i++) {
        const b = buf[idx];
        const v = -y[i] + b;
        buf[idx] = y[i] + b * 0.5;
        idx = (idx + 1) % largo;
        y[i] = v;
      }
    }
  }
  return salida;
}

/** Eco ping-pong (corchea con puntillo). */
function eco(entrada, tiempo = PULSO * 0.75, realim = 0.38) {
  const salida = new Pista(entrada.n / SR);
  const d = Math.round(tiempo * SR);
  for (let i = 0; i < entrada.n; i++) {
    const l = i >= d ? salida.R[i - d] * realim + entrada.L[i - d] * 0.6 : 0;
    const r = i >= d ? salida.L[i - d] * realim : 0;
    salida.L[i] = l;
    salida.R[i] = r;
  }
  return salida;
}

/* ------------------------------------------------------------------ arreglo */

const TONOS = {
  // re menor: Rem – Sib – Fa – Do (i–VI–III–VII).
  "re menor": [
    { bajo: 38, acorde: [62, 65, 69] },
    { bajo: 34, acorde: [62, 65, 70] },
    { bajo: 41, acorde: [60, 65, 69] },
    { bajo: 36, acorde: [60, 64, 67] },
  ],
  // fa mayor: Fa – Do – Rem – Sib (I–V–vi–IV).
  "fa mayor": [
    { bajo: 41, acorde: [65, 69, 72] },
    { bajo: 36, acorde: [64, 67, 72] },
    { bajo: 38, acorde: [62, 65, 69] },
    { bajo: 34, acorde: [62, 65, 70] },
  ],
};

/** Figura del arpegio (índices de nota del acorde; 3 = octava de la primera). */
const FIGURA = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2];

function componer(id) {
  const datos = estructura.trailers[id];
  const tono = TONOS[datos.tonalidad];
  const compases = datos.secciones.reduce((s, x) => s + x.compases, 0);
  const largo = compases * COMPAS + 3;
  const bat = new Pista(largo);
  const graves = new Pista(largo);
  const armonia = new Pista(largo);
  const melodia = new Pista(largo);
  const envios = new Pista(largo);
  const duck = new Float32Array(Math.ceil(largo * SR));
  const familia = datos.tonalidad === "fa mayor";

  let c0 = 0;
  for (const seccion of datos.secciones) {
    for (let b = 0; b < seccion.compases; b++) {
      const cc = c0 + b;
      const t = cc * COMPAS;
      const { bajo: raiz, acorde } = tono[cc % 4];
      const ultimo = b === seccion.compases - 1;
      const tipo = seccion.id;
      const pulsoT = (n) => t + n * PULSO;

      // Colchón (siempre), con el filtro según la sección.
      const corte =
        tipo === "intro"
          ? (x) => 500 + 1500 * Math.min(1, Math.max(0, (x - c0 * COMPAS) / (seccion.compases * COMPAS)))
          : tipo === "coro"
            ? () => 3200
            : tipo === "final"
              ? (x) => 2600 * Math.exp(-Math.max(0, x - c0 * COMPAS) / 3) + 400
              : () => 1700;
      const gColchon = tipo === "coro" ? 0.85 : tipo === "final" ? (b === 0 ? 1 : 0) : 1;
      if (gColchon > 0) colchon(armonia, t, tipo === "final" ? seccion.compases * COMPAS - 0.4 : COMPAS, acorde, gColchon, corte);

      if (tipo === "intro") {
        if (b >= 1 || seccion.compases === 1) for (let n = 0; n < 8; n++) pulsado(melodia, t + n * PULSO * 0.5, acorde[FIGURA[n] % 3] + 12, 0.45, 0.35, n % 2 ? 0.3 : -0.3);
        if (ultimo) subida(envios, pulsoT(2), PULSO * 2, 0.35);
      }

      if (tipo === "verso" || tipo === "coro") {
        for (let n = 0; n < 4; n++) bombo(bat, pulsoT(n), 1, duck);
        for (const n of [1, 3]) palmas(bat, pulsoT(n), tipo === "coro" ? 1 : 0.7);
        for (let n = 0; n < 8; n++) {
          const abierto = tipo === "coro" && n % 2 === 1;
          platillo(bat, t + n * PULSO * 0.5, n % 2 ? 0.9 : 0.45, abierto, n % 2 ? 0.25 : -0.2);
        }
        if (tipo === "coro") for (let n = 0; n < 16; n += 2) platillo(bat, t + (n + 1) * PULSO * 0.25, 0.3, false, 0.35);
        // Bajo en corcheas a contratiempo (y la octava en el coro).
        for (let n = 0; n < 8; n++) {
          const nota = tipo === "coro" && n % 4 === 3 ? raiz + 12 : raiz;
          bajo(graves, t + n * PULSO * 0.5 + (n % 2 === 0 ? PULSO * 0.25 : 0), PULSO * 0.22, nota, n % 2 ? 1 : 0.85);
        }
        // Arpegio: en semicorcheas en el coro; en corcheas (y más oscuro) en el verso.
        const paso = tipo === "coro" ? 0.25 : 0.5;
        for (let n = 0; n < 4 / paso; n++) {
          const i = FIGURA[n % 16];
          const nota = (i === 3 ? acorde[0] + 12 : acorde[i]) + (tipo === "coro" ? 12 : 0);
          if (familia && tipo === "coro" && n % 4 === 0) campana(melodia, t + n * PULSO * paso, nota + 12, 0.5, 0);
          pulsado(melodia, t + n * PULSO * paso, nota, tipo === "coro" ? 0.55 : 0.42, tipo === "coro" ? 1 : 0.45, n % 2 ? 0.35 : -0.35);
        }
        if (b === 0 && tipo === "coro") crash(bat, t, 1);
      }

      if (tipo === "corte") {
        // Un compás de quiebre: redoble que crece y subida; el último medio pulso, silencio.
        for (let n = 0; n < 14; n++) palmas(bat, t + n * PULSO * 0.25, 0.25 + (n / 14) * 0.75);
        subida(envios, t, COMPAS - PULSO * 0.25, 0.6);
        bajo(graves, t, PULSO * 1.5, raiz, 0.8);
      }

      if (tipo === "suave") {
        for (let n = 0; n < 8; n++) {
          const i = FIGURA[(n * 2) % 16];
          campana(melodia, t + n * PULSO * 0.5, (i === 3 ? acorde[0] + 12 : acorde[i]) + 12, 0.42, n % 2 ? 0.4 : -0.4);
          platillo(bat, t + n * PULSO * 0.5, n % 2 ? 0.35 : 0.18, false, 0.3);
        }
        bajo(graves, t, COMPAS * 0.95, raiz, 0.55);
        for (const n of [1, 3]) palmas(bat, pulsoT(n), 0.3);
      }

      if (tipo === "final" && b === 0) {
        bombo(bat, t, 1.1, duck);
        golpeGrave(bat, t, 0.9);
        crash(bat, t, 1.2);
        bajo(graves, t, COMPAS * 1.5, raiz, 0.9);
        for (let n = 0; n < 8; n++) campana(melodia, t + n * PULSO * 0.5, acorde[n % 3] + 12 + (n > 3 ? 12 : 0), 0.4 * (1 - n / 10), n % 2 ? 0.4 : -0.4);
      }
    }
    c0 += seccion.compases;
  }

  // Bombeo: el colchón y el bajo se agachan con cada bombo.
  for (let i = 0; i < armonia.n; i++) {
    const g = 1 - 0.6 * (duck[i] ?? 0);
    armonia.L[i] *= g;
    armonia.R[i] *= g;
    const gb = 1 - 0.45 * (duck[i] ?? 0);
    graves.L[i] *= gb;
    graves.R[i] *= gb;
  }

  const sala = new Pista(largo);
  sala.sumar(armonia, 0.5);
  sala.sumar(melodia, 0.45);
  sala.sumar(envios, 0.6);
  sala.sumar(bat, 0.08);
  const rev = reverb(sala);
  const ecos = eco(melodia);

  const mezcla = new Pista(largo);
  mezcla.sumar(bat, 1);
  mezcla.sumar(graves, 0.9);
  mezcla.sumar(armonia, 1);
  mezcla.sumar(melodia, 0.85);
  mezcla.sumar(envios, 0.8);
  mezcla.sumar(ecos, 0.3);
  mezcla.sumar(rev, 0.55);
  return masterizar(mezcla, compases * COMPAS + 2.5);
}

/** Saturación suave, recorte al largo y normalización a -1 dBFS. */
function masterizar(p, segundos) {
  const n = Math.min(p.n, Math.round(segundos * SR));
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  let pico = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(p.L[i] * 1.1);
    R[i] = Math.tanh(p.R[i] * 1.1);
    pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = 0.89 / (pico || 1);
  for (let i = 0; i < n; i++) {
    L[i] *= g;
    R[i] *= g;
  }
  return { L, R };
}

/* ------------------------------------------------------------------ efectos sueltos */

/** Una receta de lib/sound/recipes.ts, como la toca el motor de la app (WebAudio). */
function receta(voces) {
  const largo = Math.max(...voces.map((v) => (v.at ?? 0) + v.duration)) + 0.05;
  const p = new Pista(largo);
  for (const v of voces) {
    const i0 = Math.round((v.at ?? 0) * SR);
    const n = Math.round(v.duration * SR);
    const ataque = Math.max(v.attack ?? 0.005, 0.001);
    const hasta = v.to ?? v.from;
    const bp = new Biquad();
    let fase = 0;
    for (let k = 0; k < n; k++) {
      const t = k / SR;
      const x = k / n;
      const f = v.from * (hasta / v.from) ** x;
      // Ataque lineal y caída exponencial hasta 0.0001 al final (como en el motor).
      const env = t < ataque ? (t / ataque) * v.gain : v.gain * (0.0001 / v.gain) ** ((t - ataque) / Math.max(1e-3, v.duration - ataque));
      let s;
      if (v.wave === "noise") {
        if (k % 32 === 0) bp.poner("bp", f, v.q ?? 1);
        s = bp.paso(ruido()) * 2.2;
      } else {
        fase = (fase + f / SR) % 1;
        if (v.wave === "sine") s = Math.sin(2 * Math.PI * fase);
        else if (v.wave === "triangle") s = 1 - 4 * Math.abs(fase - 0.5);
        else if (v.wave === "square") s = fase < 0.5 ? 1 : -1;
        else s = sierra(fase, f / SR);
      }
      p.poner(i0 + k, s * env);
    }
  }
  return p;
}

function efectoPropio(id) {
  if (id === "golpe") {
    const p = new Pista(2.2);
    golpeGrave(p, 0, 1);
    bombo(p, 0, 0.8);
    crash(p, 0, 0.7);
    const r = reverb(p, 0.86, 0.35);
    p.sumar(r, 0.35);
    return p;
  }
  if (id === "brillo") {
    const p = new Pista(2.0);
    [84, 88, 91, 95, 100].forEach((m, i) => campana(p, i * 0.045, m, 0.6 - i * 0.06, (i - 2) * 0.3));
    const hp = new Biquad();
    hp.poner("hp", 6000, 0.7);
    for (let k = 0; k < 0.9 * SR; k++) p.poner(k, hp.paso(ruido()) * Math.exp(-k / SR / 0.25) * 0.12, 0.2);
    p.sumar(reverb(p, 0.86, 0.2), 0.5);
    return p;
  }
  if (id === "subida") {
    const p = new Pista(1.3);
    subida(p, 0, 1.0, 0.8);
    let fase = 0;
    for (let k = 0; k < 1.0 * SR; k++) {
      const t = k / SR;
      fase += (2 * Math.PI * (180 * 4 ** t)) / SR;
      p.poner(k, Math.sin(fase) * t * 0.25);
    }
    return p;
  }
  throw new Error(id);
}

/* ------------------------------------------------------------------ WAV */

function escribirWav(archivo, { L, R }, normalizar = false) {
  let g = 1;
  if (normalizar) {
    let pico = 0;
    for (let i = 0; i < L.length; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
    g = 0.8 / (pico || 1);
  }
  const n = L.length;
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
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4);
  }
  writeFileSync(archivo, buf);
  console.log(`  ${archivo.replace(RAIZ_APP + "/", "")}  ${(n / SR).toFixed(2)} s`);
}

/* ------------------------------------------------------------------ main */

mkdirSync(SALIDA, { recursive: true });

console.log("Música:");
for (const id of Object.keys(estructura.trailers)) {
  const archivo = join(SALIDA, estructura.trailers[id].musica.replace(/^audio\//, ""));
  escribirWav(archivo, componer(id));
}

console.log("Efectos:");
const { RECIPES } = await import(pathToFileURL(join(RAIZ_APP, "lib/sound/recipes.ts")).href);
for (const id of ["tick", "select", "open", "success", "coin", "whoosh", "intro"]) {
  escribirWav(join(SALIDA, `sfx-${id}.wav`), receta(RECIPES[id]), true);
}
for (const id of ["golpe", "brillo", "subida"]) {
  escribirWav(join(SALIDA, `sfx-${id}.wav`), efectoPropio(id), true);
}
