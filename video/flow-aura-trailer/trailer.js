/*
 * flow-aura · trailer vertical (1080 × 1920, 30 cps, ~69 s).
 *
 * Tres capas: #bg (canvas: luz, rieles, destellos), #world (celular, notebook y tele en CSS 3D
 * con capturas reales de la app) y #fg (canvas: textos, mano, voz y el logo del cierre).
 * renderFrame(t) deja el cuadro t listo, sin estado entre cuadros: render.mjs pide cualquier
 * cuadro en cualquier orden.
 *
 * Los tiempos están en compases (T(compás, pulso)) y tempo.js dice en qué segundo cae cada uno
 * según la edición de la canción: para otra pista se cambia tempo.js, no esto. Guion: STORYBOARD.md.
 */
(() => {
  "use strict";

  // ---------------------------------------------------------------- tempo
  // compases → segundos según la edición de la canción (tempo.js)
  const { T, barAt, DURATION } = globalThis.FLOW_AURA_TEMPO;
  const FPS = 30;

  /** Encuadre de toda la escena 3D: las poses se escriben alrededor del centro del cuadro. */
  const FRAME = { dy: -100, s: 1.14 };
  const W = 1080;
  const H = 1920;
  const CX = W / 2;
  const CY = H / 2;
  const C = {
    bg: "#07070b",
    ink: "#f5f5fa",
    ink2: "#a1a1b5",
    teal: "#00ddb3",
    cyan: "#22d3ee",
    violet: "#7b5cff",
    magenta: "#e040fb",
  };

  // ---------------------------------------------------------------- utilidades
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    linear: (k) => k,
    outCubic: (k) => 1 - Math.pow(1 - k, 3),
    inCubic: (k) => k * k * k,
    inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    outExpo: (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)),
    inExpo: (k) => (k <= 0 ? 0 : Math.pow(2, 10 * k - 10)),
    inOutExpo: (k) =>
      k <= 0
        ? 0
        : k >= 1
          ? 1
          : k < 0.5
            ? Math.pow(2, 20 * k - 10) / 2
            : (2 - Math.pow(2, -20 * k + 10)) / 2,
    outBack: (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2),
    outQuint: (k) => 1 - Math.pow(1 - k, 5),
  };
  const { outCubic, inCubic, inOutCubic, outExpo, outBack } = E;

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = (hex, a) => {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };
  function mix(h1, h2, k) {
    const a = hexRgb(h1);
    const b = hexRgb(h2);
    return (
      "#" +
      a
        .map((v, i) =>
          Math.round(lerp(v, b[i], k))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  }
  const font = (weight, size, family = "Outfit") =>
    `${weight} ${size}px ${family === "Inter" ? '"Inter", system-ui' : '"Outfit"'}, sans-serif`;

  const bgCanvas = document.getElementById("bg");
  const fgCanvas = document.getElementById("fg");
  const bgx = bgCanvas.getContext("2d");
  const fgx = fgCanvas.getContext("2d");
  /** Contexto activo de las funciones de dibujo (bg o fg). */
  let ctx = fgx;

  function glowDot(x, y, r, color, a = 1, halo = 7) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * halo);
    g.addColorStop(0, rgba(color, 0.55 * a));
    g.addColorStop(0.25, rgba(color, 0.18 * a));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * halo, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function bloom(x, y, r, color, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(0.45, rgba(color, a * 0.35));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function auraGradient(x0, x1, y = 0) {
    const g = ctx.createLinearGradient(x0, y, x1, y);
    g.addColorStop(0, C.teal);
    g.addColorStop(0.52, C.cyan);
    g.addColorStop(1, C.violet);
    return g;
  }

  /** Texto letra por letra (desenfoque → nítido). runs: [{ s, weight, size, fill, ls }]. */
  function textRuns(runs, x, y, p, opts = {}) {
    const { align = "center", stagger = 0.05, rise = 26, blur = 10, alpha = 1 } = opts;
    if (alpha <= 0 || p <= 0) return 0;
    const chars = [];
    let total = 0;
    for (const run of runs) {
      ctx.font = font(run.weight, run.size, run.family);
      ctx.letterSpacing = (run.ls || 0) + "px";
      for (let i = 0; i < run.s.length; i++) {
        const before =
          ctx.measureText(run.s.slice(0, i + 1)).width - ctx.measureText(run.s[i]).width;
        chars.push({ ch: run.s[i], run, x: total + before });
      }
      total += ctx.measureText(run.s).width;
    }
    const x0 = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
    const base = ctx.globalAlpha;
    const n = chars.length;
    const span = 1 + stagger * (n - 1);
    ctx.save();
    ctx.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      const c = chars[i];
      if (c.ch === " ") continue;
      const k = clamp(p * span - i * stagger);
      if (k <= 0) continue;
      const e = outCubic(k);
      ctx.font = font(c.run.weight, c.run.size, c.run.family);
      ctx.letterSpacing = (c.run.ls || 0) + "px";
      ctx.globalAlpha = base * alpha * clamp(k * 1.6);
      ctx.filter = k < 1 ? `blur(${((1 - e) * blur).toFixed(2)}px)` : "none";
      const fill = typeof c.run.fill === "function" ? c.run.fill(x0, x0 + total) : c.run.fill;
      ctx.fillStyle = fill;
      ctx.fillText(c.ch, x0 + c.x, y + (1 - e) * rise);
    }
    ctx.restore();
    return total;
  }
  function measureRuns(runs) {
    let total = 0;
    for (const run of runs) {
      ctx.font = font(run.weight, run.size, run.family);
      ctx.letterSpacing = (run.ls || 0) + "px";
      total += ctx.measureText(run.s).width;
    }
    ctx.letterSpacing = "0px";
    return total;
  }
  /** «con *aura propia*.»: lo que va entre asteriscos lleva el degradé de marca. */
  function parseRich(str, weight, size) {
    const parts = str.split("*");
    return parts
      .map((s, i) => ({
        s,
        weight,
        size,
        fill: i % 2 ? (x0, x1) => auraGradient(x0, x1) : C.ink,
      }))
      .filter((r) => r.s.length);
  }

  // ---------------------------------------------------------------- dispositivos (DOM 3D)
  const world = document.getElementById("world");
  const SHOTS = "shots/";
  const MARK_SVG = `<svg viewBox="334 23 124 124" class="mark"><defs><linearGradient id="mg" x1="346" y1="40" x2="446" y2="130" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#00ddb3"/><stop offset=".52" stop-color="#22d3ee"/><stop offset="1" stop-color="#7b5cff"/></linearGradient></defs><g fill="none" stroke="url(#mg)" stroke-linecap="round"><circle cx="396" cy="85" r="31" stroke-width="20"/><path d="M350.1 111.5 A53 53 0 0 1 414.1 35.2" stroke-width="5" stroke-opacity=".75"/><path d="M441.9 58.5 A53 53 0 0 1 422.5 130.9" stroke-width="5" stroke-opacity=".4"/></g><path d="M391 75 L391 95 L408 85 Z" fill="url(#mg)" stroke="url(#mg)" stroke-width="5" stroke-linejoin="round"/></svg>`;

  const SPEC = {
    phone: { w: 404, h: 868, screen: [380, 844] },
    laptop: { w: 912, h: 590, screen: [880, 550] },
    tv: { w: 1016, h: 579, screen: [1000, 563] },
  };

  function buildDevice(d) {
    const spec = SPEC[d.kind];
    const el = document.createElement("div");
    el.className = `dev ${d.kind}`;
    el.style.display = "none";
    const halo = '<div class="halo"></div>';
    const screen = '<div class="screen"><div class="imgs"></div><div class="sheen"></div></div>';
    if (d.kind === "phone") {
      el.innerHTML = `${halo}<div class="slab" style="transform:translateZ(-10px)"></div><div class="slab" style="transform:translateZ(-5px)"></div><div class="face">${screen}<div class="island"></div></div><div class="back" style="transform:rotateY(180deg) translateZ(12px)"><div class="bump"><i style="left:16px;top:16px"></i><i style="left:96px;top:16px"></i><i style="left:16px;top:96px"></i></div>${MARK_SVG}</div>`;
    } else if (d.kind === "laptop") {
      el.innerHTML = `${halo}<div class="lid"><div class="slab" style="transform:translateZ(-8px)"></div><div class="slab" style="transform:translateZ(-4px)"></div><div class="face">${screen}</div><div class="back" style="transform:rotateY(180deg) translateZ(10px)">${MARK_SVG}</div></div><div class="base"><div class="keys"></div><div class="pad"></div></div>`;
    } else {
      el.innerHTML = `${halo}<div class="neck"></div><div class="foot"></div><div class="slab" style="transform:translateZ(-12px)"></div><div class="slab" style="transform:translateZ(-6px)"></div><div class="face">${screen}</div><div class="back" style="transform:rotateY(180deg) translateZ(14px)">${MARK_SVG}</div>`;
    }
    world.appendChild(el);
    d.el = el;
    d.lid = el.querySelector(".lid");
    d.halo = el.querySelector(".halo");
    d.sheen = el.querySelector(".sheen");
    const imgs = el.querySelector(".imgs");
    d.imgEls = {};
    for (const [, name] of d.screens) {
      if (d.imgEls[name]) continue;
      const img = document.createElement("img");
      img.src = SHOTS + name + ".jpg";
      img.style.width = spec.screen[0] + "px";
      img.style.opacity = "0";
      imgs.appendChild(img);
      d.imgEls[name] = img;
    }
    d.spec = spec;
  }

  const P = (o = {}) => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, o: 1, ...o });
  /** Pista con claves [tiempo, valor, curva]: interpola con la curva de la clave de llegada. */
  function track(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, ease = "inOutCubic"] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const k = E[ease](seg(t, t0, t1));
        if (typeof v0 === "number") return lerp(v0, v1, k);
        const out = {};
        for (const key in v0) out[key] = lerp(v0[key], v1[key], k);
        return out;
      }
    }
    return keys[keys.length - 1][1];
  }

  function updateDevice(d, t) {
    const k0 = d.keys[0][0];
    const k1 = d.keys[d.keys.length - 1][0];
    if (t < k0 || t > k1) {
      d.el.style.display = "none";
      return;
    }
    d.el.style.display = "block";
    const p = track(d.keys, t);
    const spec = d.spec;
    d.el.style.width = spec.w + "px";
    d.el.style.height = spec.h + "px";
    d.el.style.marginLeft = -spec.w / 2 + "px";
    d.el.style.marginTop = -spec.h / 2 + "px";
    d.el.style.opacity = p.o.toFixed(3);
    d.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,${p.z.toFixed(1)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg) scale(${p.s.toFixed(4)})`;
    if (d.lid)
      d.lid.style.transform = `rotateX(${(d.lidAngle ? track(d.lidAngle, t) : 0).toFixed(2)}deg)`;
    // brillo que cruza la pantalla según el giro
    d.sheen.style.backgroundPosition = `${(50 + p.ry * 1.4 + p.rx * 0.6).toFixed(1)}% 0`;
    d.sheen.style.opacity = (0.35 + Math.min(1, Math.abs(p.ry) / 45) * 0.5).toFixed(2);
    d.halo.style.opacity = (d.haloA ?? 1).toString();
    // pantalla: imagen activa (fundido de 0,18 s) y scroll
    let cur = d.screens[0][1];
    let prev = null;
    let since = 99;
    for (const [ts, name] of d.screens) {
      if (t >= ts) {
        if (name !== cur) prev = cur;
        cur = name;
        since = t - ts;
      }
    }
    const fade = clamp(since / 0.18);
    const scroll = d.scroll ? track(d.scroll, t) : 0;
    for (const [name, img] of Object.entries(d.imgEls)) {
      const a = name === cur ? 1 : name === prev ? 1 - fade : 0;
      img.style.opacity = (name === cur ? 1 : a).toFixed(3);
      img.style.zIndex = name === cur ? "2" : "1";
      if (name === cur) img.style.opacity = (prev ? fade : 1).toFixed(3);
      if (a > 0 || name === cur) {
        const ih = img.naturalHeight * (spec.screen[0] / (img.naturalWidth || 1));
        const max = Math.max(0, ih - spec.screen[1]);
        img.style.transform = `translateY(${(-scroll * max).toFixed(1)}px)`;
      }
    }
  }

  // Poses de referencia
  const OUT_L = P({ x: -1400, ry: -60, z: -400, o: 1 });
  const OUT_R = P({ x: 1400, ry: 60, z: -400, o: 1 });
  const DEEP = P({ z: -4200, ry: -70, rx: 18, o: 0 });
  const UP = P({ y: -2200, rx: 50 });

  /**
   * Guion de dispositivos. Cada uno: tipo, claves de pose, pantallas [[t, captura]] y scroll.
   * Los nombres de las capturas son los de shots/ (d- notebook, m- celular, t- tele).
   */
  const DEVICES = [
    // 2–6 · la notebook llega desde el fondo con la landing y queda a la izquierda
    {
      kind: "laptop",
      keys: [
        [T(2) - 0.05, DEEP],
        [T(2) + 1.0, P({ y: 130, rx: -14, ry: -24, z: 60 }), "outExpo"],
        [T(4) - 0.3, P({ y: 120, rx: -10, ry: -8, z: 120 }), "linear"],
        [T(4) + 0.35, P({ x: -205, y: 330, z: -60, rx: -8, ry: 26, s: 0.6 }), "inOutExpo"],
        [T(6) - 0.25, P({ x: -215, y: 330, z: -20, rx: -8, ry: 20, s: 0.6 }), "linear"],
        [T(6) + 0.2, OUT_L, "inExpo"],
      ],
      lidAngle: [
        [T(2), -70],
        [T(2) + 1.1, 0, "outCubic"],
      ],
      screens: [
        [0, "d-conoce"],
        [T(4), "d-home"],
      ],
      scroll: [
        [T(2) + 0.6, 0],
        [T(4) - 0.1, 0.32, "inOutCubic"],
        [T(4), 0],
        [T(6), 0.12, "linear"],
      ],
    },
    // 4–6 · la tele sube atrás
    {
      kind: "tv",
      keys: [
        [T(4), P({ y: 1500, z: -700, rx: -30, s: 0.95 })],
        [T(4) + 0.8, P({ y: -120, z: -620, s: 0.95 }), "outExpo"],
        [T(6) - 0.25, P({ y: -110, z: -560, ry: -5, s: 0.95 }), "linear"],
        [T(6) + 0.2, UP, "inExpo"],
      ],
      screens: [[0, "t-home"]],
    },
    // 4–6 · el celular entra girando desde la derecha
    {
      kind: "phone",
      keys: [
        [T(4, 1), P({ x: 900, y: 200, z: 300, ry: 540, rz: 20 })],
        [T(4, 1) + 1.0, P({ x: 260, y: 360, z: 160, ry: -18, rz: 0, s: 0.62 }), "outExpo"],
        [T(6) - 0.25, P({ x: 250, y: 350, z: 190, ry: -12, s: 0.62 }), "linear"],
        [T(6) + 0.2, OUT_R, "inExpo"],
      ],
      screens: [[0, "m-home"]],
      scroll: [
        [T(4, 2), 0],
        [T(6), 0.05, "linear"],
      ],
    },
    // 6–8 · perfiles: notebook al frente y celular al costado
    {
      kind: "laptop",
      keys: [
        [T(6), P({ y: 2000, rx: -60, z: -300 })],
        [T(6) + 0.75, P({ x: -40, y: 220, rx: -12, ry: 14, z: 0, s: 0.86 }), "outExpo"],
        [T(8) - 0.25, P({ x: -30, y: 210, rx: -10, ry: 4, z: 60, s: 0.86 }), "linear"],
        [T(8) + 0.2, OUT_L, "inExpo"],
      ],
      screens: [[0, "d-perfiles"]],
    },
    {
      kind: "phone",
      keys: [
        [T(6, 2), P({ x: 1100, y: 700, ry: -120, z: 200 })],
        [T(6, 2) + 0.7, P({ x: 330, y: 560, ry: -20, rz: 4, z: 260, s: 0.5 }), "outExpo"],
        [T(8) - 0.25, P({ x: 320, y: 545, ry: -14, rz: 4, z: 280, s: 0.5 }), "linear"],
        [T(8) + 0.2, OUT_R, "inExpo"],
      ],
      screens: [[0, "m-perfiles"]],
    },
    // 8–10 · la tele grande con el hero
    {
      kind: "tv",
      keys: [
        [T(8), P({ z: -2600, ry: 35, o: 0 })],
        [T(8) + 0.9, P({ y: 230, ry: 22, rx: -4, z: 0, s: 0.98 }), "outExpo"],
        [T(10) - 0.3, P({ y: 230, ry: -8, rx: -2, z: 120, s: 1.0 }), "linear"],
        [T(10) + 0.2, UP, "inExpo"],
      ],
      screens: [[0, "t-home"]],
    },
    // 10–12 · el celular grande baja por el catálogo y se lanza hacia la cámara
    {
      kind: "phone",
      keys: [
        [T(10), P({ y: 2100, rx: -40, ry: 30 })],
        [T(10) + 0.7, P({ y: 230, rx: 8, ry: 16, rz: -3, s: 1.08 }), "outExpo"],
        [T(12) - 0.5, P({ y: 220, rx: 4, ry: -10, rz: 2, s: 1.1 }), "linear"],
        [T(12), P({ y: 120, z: 1900, ry: -200, s: 1.1, o: 1 }), "inExpo"],
      ],
      screens: [[0, "m-home"]],
      scroll: [
        [T(10) + 0.4, 0],
        [T(12) - 0.5, 0.75, "inOutCubic"],
      ],
    },
    // ---- primer drop: un compás por función
    deviceIn(
      "laptop",
      12,
      1,
      "d-title",
      P({ y: 250, rx: -12, ry: 18, s: 0.98 }),
      P({ y: 240, rx: -10, ry: -10, s: 1.02 }),
      "deep",
    ),
    deviceIn(
      "tv",
      13,
      1,
      "t-watch",
      P({ y: 250, ry: -22, s: 1.0 }),
      P({ y: 250, ry: 8, s: 1.04 }),
      "right",
    ),
    deviceIn(
      "laptop",
      14,
      1,
      "d-live",
      P({ x: -110, y: 230, rx: -12, ry: 22, s: 0.86 }),
      P({ x: -100, y: 230, rx: -10, ry: 10, s: 0.88 }),
      "left",
    ),
    deviceIn(
      "phone",
      14,
      1,
      "m-live",
      P({ x: 300, y: 560, ry: -24, z: 260, s: 0.55 }),
      P({ x: 290, y: 550, ry: -12, z: 290, s: 0.55 }),
      "right",
      0.12,
    ),
    deviceIn(
      "phone",
      15,
      1,
      "m-search",
      P({ x: -250, y: 420, ry: 24, z: 200, s: 0.72 }),
      P({ x: -240, y: 410, ry: 12, z: 220, s: 0.72 }),
      "left",
    ),
    deviceIn(
      "laptop",
      15,
      1,
      "d-search",
      P({ x: 170, y: 250, rx: -12, ry: -26, z: -200, s: 0.8 }),
      P({ x: 160, y: 250, rx: -10, ry: -16, z: -180, s: 0.8 }),
      "right",
      0.1,
      [
        [T(15), 0],
        [T(16), 0.5, "inOutCubic"],
      ],
    ),
    deviceIn(
      "tv",
      16,
      1,
      "t-title",
      P({ y: 230, ry: 24, rx: -3, s: 1.0 }),
      P({ y: 230, ry: -6, s: 1.03 }),
      "deep",
    ),
    deviceIn(
      "tv",
      17,
      1,
      "t-kids",
      P({ x: 120, y: 150, z: -300, ry: -16, s: 0.92 }),
      P({ x: 110, y: 150, z: -280, ry: -6, s: 0.92 }),
      "right",
    ),
    deviceIn(
      "phone",
      17,
      1,
      "m-kids",
      P({ x: -270, y: 470, z: 240, ry: 22, rz: -4, s: 0.66 }),
      P({ x: -260, y: 460, z: 260, ry: 10, rz: -2, s: 0.66 }),
      "left",
      0.1,
    ),
    deviceIn(
      "tv",
      18,
      1,
      "t-ingresar",
      P({ x: -60, y: 120, z: -320, ry: 18, s: 0.92 }),
      P({ x: -50, y: 120, z: -300, ry: 6, s: 0.92 }),
      "left",
    ),
    deviceIn(
      "phone",
      18,
      1,
      "m-activar",
      P({ x: 300, y: 500, z: 260, ry: -22, rz: 5, s: 0.62 }),
      P({ x: 290, y: 490, z: 280, ry: -10, rz: 3, s: 0.62 }),
      "right",
      0.1,
    ),
    deviceIn(
      "tv",
      19,
      1,
      "t-home",
      P({ y: -10, z: -700, s: 0.9 }),
      P({ y: -10, z: -640, ry: -4, s: 0.9 }),
      "up",
    ),
    deviceIn(
      "laptop",
      19,
      1,
      "d-ingresar",
      P({ x: -230, y: 420, z: -80, rx: -10, ry: 24, s: 0.58 }),
      P({ x: -220, y: 410, z: -60, rx: -8, ry: 14, s: 0.58 }),
      "left",
      0.08,
    ),
    deviceIn(
      "phone",
      19,
      1,
      "m-perfiles",
      P({ x: 300, y: 520, z: 200, ry: -22, s: 0.5 }),
      P({ x: 290, y: 510, z: 230, ry: -12, s: 0.5 }),
      "right",
      0.16,
    ),
    // ---- pausa: gestos, voz y señas
    deviceIn(
      "laptop",
      20,
      2,
      "d-gestos",
      P({ y: 190, rx: -14, ry: 22, s: 0.95 }),
      P({ y: 180, rx: -10, ry: -16, s: 0.98 }),
      "deep",
    ),
    deviceIn(
      "tv",
      22,
      1,
      "t-title",
      P({ y: 170, ry: -20, s: 0.98 }),
      P({ y: 160, ry: 6, s: 1.0 }),
      "right",
    ),
    deviceIn(
      "laptop",
      23,
      1,
      "d-senas",
      P({ y: 190, rx: -12, ry: 20, s: 0.98 }),
      P({ y: 180, rx: -10, ry: -6, s: 1.0 }),
      "left",
    ),
    // ---- subida: el lobby de juegos
    deviceIn(
      "laptop",
      24,
      2,
      "d-games",
      P({ y: 210, rx: -14, ry: -20, s: 0.94 }),
      P({ y: 200, rx: -6, ry: 10, s: 0.98, z: 160 }),
      "deep",
      0,
      [
        [T(24), 0],
        [T(26), 0.35, "inOutCubic"],
      ],
    ),
    // ---- segundo drop: Aura Flow
    {
      kind: "tv",
      keys: [
        [T(26), P({ z: -3000, rx: 20, o: 0 })],
        [T(26) + 0.8, P({ y: 70, rx: -4, ry: 10, s: 1.0 }), "outExpo"],
        [T(29) - 0.3, P({ y: 70, rx: -2, ry: -8, z: 100, s: 1.02 }), "linear"],
        [T(29) + 0.15, UP, "inExpo"],
      ],
      screens: [
        [0, "t-flow-0"],
        [T(26, 2), "t-flow-1"],
        [T(27, 0), "t-flow-2"],
        [T(27, 2), "t-flow-3"],
        [T(28, 0), "t-flow-win"],
      ],
    },
    {
      kind: "phone",
      keys: [
        [T(26, 1), P({ x: -900, y: 900, ry: -300, rz: -30 })],
        [T(26, 1) + 0.8, P({ x: -270, y: 580, z: 300, ry: 18, rz: -6, s: 0.55 }), "outExpo"],
        [T(29) - 0.3, P({ x: -260, y: 570, z: 320, ry: 8, rz: -4, s: 0.55 }), "linear"],
        [T(29) + 0.15, OUT_L, "inExpo"],
      ],
      screens: [
        [0, "m-flow-0"],
        [T(26, 2), "m-flow-1"],
        [T(27, 0), "m-flow-2"],
        [T(27, 2), "m-flow-3"],
      ],
    },
    {
      kind: "phone",
      keys: [
        [T(26, 2), P({ x: 900, y: 900, ry: 300, rz: 30 })],
        [T(26, 2) + 0.8, P({ x: 280, y: 600, z: 260, ry: -18, rz: 6, s: 0.55 }), "outExpo"],
        [T(29) - 0.3, P({ x: 270, y: 590, z: 280, ry: -8, rz: 4, s: 0.55 }), "linear"],
        [T(29) + 0.15, OUT_R, "inExpo"],
      ],
      screens: [
        [0, "m-flow-guess"],
        [T(28, 0), "m-flow-win"],
      ],
    },
    deviceIn(
      "tv",
      29,
      1,
      "t-games",
      P({ x: 60, y: 120, z: -300, ry: -18, s: 0.92 }),
      P({ x: 50, y: 120, z: -280, ry: -4, s: 0.92 }),
      "deep",
    ),
    deviceIn(
      "phone",
      29,
      1,
      "m-games",
      P({ x: -280, y: 520, z: 240, ry: 22, rz: -4, s: 0.6 }),
      P({ x: -270, y: 510, z: 260, ry: 10, s: 0.6 }),
      "left",
      0.08,
      [
        [T(29), 0],
        [T(30), 0.18, "inOutCubic"],
      ],
    ),
    {
      kind: "laptop",
      keys: [
        [T(30), P({ x: 1400, ry: 70, z: -300 })],
        [T(30) + 0.5, P({ y: 290, rx: -12, ry: -16, s: 0.96 }), "outExpo"],
        [T(31) - 0.25, P({ y: 280, rx: -10, ry: 10, s: 0.98 }), "linear"],
        [T(31) + 0.12, OUT_L, "inExpo"],
      ],
      screens: [
        [0, "d-trivia"],
        [T(30, 2), "d-arquero"],
      ],
    },
    deviceIn(
      "phone",
      31,
      1,
      "m-tuaura",
      P({ x: 250, y: 420, z: 200, ry: -24, rz: 4, s: 0.74 }),
      P({ x: 240, y: 410, z: 220, ry: -12, rz: 2, s: 0.74 }),
      "right",
      0.06,
      [
        [T(31), 0],
        [T(32), 0.16, "inOutCubic"],
      ],
    ),
    deviceIn(
      "laptop",
      31,
      1,
      "d-tuaura",
      P({ x: -150, y: 250, z: -220, rx: -12, ry: 26, s: 0.78 }),
      P({ x: -140, y: 250, z: -200, rx: -10, ry: 14, s: 0.78 }),
      "left",
      0,
      [
        [T(31), 0],
        [T(32), 0.35, "inOutCubic"],
      ],
    ),
    deviceIn(
      "laptop",
      32,
      1,
      "d-party",
      P({ x: -110, y: 230, rx: -12, ry: 22, s: 0.86 }),
      P({ x: -100, y: 230, rx: -10, ry: 8, s: 0.88 }),
      "deep",
    ),
    deviceIn(
      "phone",
      32,
      1,
      "m-party",
      P({ x: 300, y: 560, z: 260, ry: -24, s: 0.55 }),
      P({ x: 290, y: 550, z: 290, ry: -12, s: 0.55 }),
      "right",
      0.1,
    ),
    {
      kind: "laptop",
      keys: [
        [T(33), P({ x: -1400, ry: -70, z: -300 })],
        [T(33) + 0.5, P({ x: -150, y: 230, z: -220, rx: -12, ry: 24, s: 0.8 }), "outExpo"],
        [T(34) - 0.2, P({ x: -140, y: 230, z: -200, rx: -10, ry: 12, s: 0.8 }), "linear"],
        [T(34) + 1.2, P({ x: -260, y: 20, z: -900, ry: 40, s: 0.6 }), "inOutCubic"],
        [T(36), P({ z: -4200, o: 0, s: 0.4, ry: 160 }), "inExpo"],
      ],
      screens: [
        [0, "d-wrapped4"],
        [T(33, 2), "d-wrapped5"],
      ],
    },
    {
      kind: "phone",
      keys: [
        [T(33, 0.5), P({ x: 900, y: 600, ry: 200, z: 200 })],
        [T(33, 0.5) + 0.6, P({ x: 260, y: 430, z: 220, ry: -20, rz: 4, s: 0.72 }), "outExpo"],
        [T(34) - 0.2, P({ x: 250, y: 420, z: 240, ry: -10, rz: 2, s: 0.72 }), "linear"],
        [T(34) + 1.2, P({ x: 280, y: 200, z: -700, ry: -40, s: 0.55 }), "inOutCubic"],
        [T(36), P({ z: -4200, o: 0, s: 0.4, ry: -200 }), "inExpo"],
      ],
      screens: [
        [0, "m-wrapped1"],
        [T(33, 2), "m-wrapped2"],
        [T(33, 3), "m-wrapped3"],
      ],
    },
    {
      kind: "tv",
      keys: [
        [T(34) - 0.1, P({ y: -1400, z: -1200, rx: 30 })],
        [T(34) + 0.6, P({ y: -160, z: -1100, s: 0.9 }), "outExpo"],
        [T(35) + 0.2, P({ y: -150, z: -1000, ry: -12, s: 0.9 }), "linear"],
        [T(36), P({ z: -4200, o: 0, s: 0.4 }), "inExpo"],
      ],
      screens: [[0, "t-home"]],
    },
  ];

  /** Atajo: un dispositivo que entra en el compás `bar`, se queda `len` compases y sale. */
  function deviceIn(kind, bar, len, shot, at, end, from = "deep", delay = 0, scroll) {
    const t0 = T(bar) + delay;
    const t1 = T(bar + len);
    const src = {
      deep: DEEP,
      left: P({ x: -1300, ry: -70, z: -200, y: at.y }),
      right: P({ x: 1300, ry: 70, z: -200, y: at.y }),
      up: P({ y: -2000, rx: 40, z: at.z }),
    }[from];
    const exit = at.x < -50 ? OUT_L : at.x > 50 ? OUT_R : from === "right" ? OUT_L : OUT_R;
    return {
      kind,
      keys: [
        [t0 - 0.02, src],
        [t0 + 0.55, at, "outExpo"],
        [t1 - 0.22, end, "linear"],
        [t1 + 0.14, exit, "inExpo"],
      ],
      lidAngle:
        kind === "laptop"
          ? [
              [t0, -40],
              [t0 + 0.6, 0, "outCubic"],
            ]
          : undefined,
      screens: [[0, shot]],
      scroll,
    };
  }

  // ---------------------------------------------------------------- textos
  /** [compás inicio, compás fin, sobretítulo, titular (con *degradé*), titular 2, compás del titular 2] */
  const TITLES = [
    [1, 4, "", "Tu streaming,", "con *aura propia.*", 2],
    [4, 6, "", "En el celu, la compu", "y la *tele.*"],
    [6, 8, "PERFILES", "Cada uno, con *su aura.*"],
    [8, 10, "INICIO", "Un hero *de cine.*"],
    [10, 12, "CATÁLOGO", "Portadas y fichas *reales.*"],
    [12, 13, "FICHA", "Todo sobre *cada título.*"],
    [13, 14, "PLAYER", "Un player *propio.*"],
    [14, 15, "EN VIVO", "TV en vivo, *con guía.*"],
    [15, 16, "BUSCAR", "Por título, elenco", "o *género.*"],
    [16, 17, "EN LA TELE", "Hecha para *el control.*"],
    [17, 18, "KIDS", "Un mundo para *los chicos.*"],
    [18, 19, "ACTIVAR", "Activá la tele *con el celu.*"],
    [19, 20, "CUENTAS", "Tus perfiles, en todas", "*tus pantallas.*"],
    [20, 22, "GESTOS", "Controlala *con las manos.*"],
    [22, 23, "VOZ", "O pedíselo *con la voz.*"],
    [23, 24, "SEÑAS", "Escribí algo y miralo", "*en señas.*"],
    [24, 26, "", "Y cuando *se juntan…*"],
    [26, 27, "AURA FLOW", "La tele es *la pizarra.*"],
    [27, 28, "AURA FLOW", "Los celus, *el control.*"],
    [28, 29, "AURA FLOW", "Adivinan *en equipo.*"],
    [29, 30, "JUEGOS", "Para jugar *en familia.*"],
    [30, 31, "JUEGOS", "Trivia, arquero *y más.*"],
    [31, 32, "TU AURA", "Niveles, racha *y misiones.*"],
    [32, 33, "WATCH PARTY", "Mirá con amigos, *a la vez.*"],
    [33, 34, "TU AÑO EN AURA", "Tu año, *en historias.*"],
  ];
  function drawTitles(t) {
    for (const [b0, b1, eyebrow, l1, l2, l2bar] of TITLES) {
      const t0 = T(b0);
      const t1 = T(b1);
      if (t < t0 - 0.05 || t > t1 + 0.05) continue;
      const len = t1 - t0;
      const inDur = Math.min(0.55, len * 0.3);
      const out = 1 - seg(t, t1 - 0.2, t1);
      const y0 = l2 ? 400 : 450;
      if (eyebrow) {
        textRuns(
          [{ s: eyebrow, weight: 600, size: 30, fill: C.teal, ls: 12 }],
          CX,
          y0 - 90,
          seg(t, t0 + 0.05, t0 + inDur),
          {
            alpha: out,
            stagger: 0.03,
            rise: 12,
          },
        );
      }
      let size = 86;
      let runs = parseRich(l1, 700, size);
      while (measureRuns(runs) > 960 && size > 50) runs = parseRich(l1, 700, (size -= 4));
      textRuns(runs, CX, y0, seg(t, t0 + 0.08, t0 + 0.08 + inDur), { alpha: out, stagger: 0.025 });
      if (l2) {
        const runs2 = parseRich(l2, 700, size);
        const t2 = l2bar !== undefined ? T(l2bar) : t0 + 0.18;
        textRuns(runs2, CX, y0 + size * 1.12, seg(t, t2, t2 + inDur), {
          alpha: out,
          stagger: 0.025,
        });
      }
    }
  }

  // ---------------------------------------------------------------- fondo
  const R = rng(20261214);
  const RAILS = Array.from({ length: 84 }, (_, i) => {
    const u = (i / 83) * 2 - 1;
    return { u, phase: R(), speed: 0.55 + R() * 0.6, bright: 0.55 + R() * 0.45 };
  });
  function railColor(u) {
    const a = Math.abs(u);
    if (a < 0.12) return mix("#ffffff", "#b9fff0", a / 0.12);
    if (a < 0.35) return mix("#b9fff0", C.teal, (a - 0.12) / 0.23);
    if (a < 0.6) return mix(C.teal, C.cyan, (a - 0.35) / 0.25);
    if (a < 0.85) return mix(C.cyan, C.violet, (a - 0.6) / 0.25);
    return mix(C.violet, "#3a2a9e", (a - 0.85) / 0.15);
  }
  const RAIL_LAYER = document.createElement("canvas");
  RAIL_LAYER.width = W;
  RAIL_LAYER.height = H;
  function rails(t, t0, vpY, amount, spread = 1) {
    if (amount <= 0) return;
    const lt = t - t0;
    const lg = RAIL_LAYER.getContext("2d");
    lg.clearRect(0, 0, W, H);
    lg.save();
    lg.globalCompositeOperation = "lighter";
    for (const r of RAILS) {
      const a = Math.abs(r.u);
      const grow = outExpo(seg(lt, a * 0.35, a * 0.35 + 0.75));
      if (grow <= 0) continue;
      const sway = Math.sin(lt * 1.8 + r.u * 4) * 26;
      const bx = CX + r.u * 1500 * spread + sway;
      const by = H + 80;
      const ex = lerp(CX, bx, grow);
      const ey = lerp(vpY, by, grow);
      const col = railColor(r.u);
      const alpha = r.bright * (a > 0.9 ? 0.5 : 1);
      const g = lg.createLinearGradient(CX, vpY, ex, ey);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.2, rgba(col, 0.5 * alpha));
      g.addColorStop(1, rgba(col, alpha));
      lg.strokeStyle = g;
      lg.lineWidth = 2 + 16 * Math.pow(1 - a, 2.2);
      lg.beginPath();
      lg.moveTo(CX, vpY);
      lg.lineTo(ex, ey);
      lg.stroke();
      const s = (lt * r.speed + r.phase) % 1;
      if (s < grow) {
        const q = Math.max(0, s - 0.08);
        lg.strokeStyle = rgba("#ffffff", 0.7 * alpha * s);
        lg.lineWidth = 1 + 4 * (1 - a) * s;
        lg.beginPath();
        lg.moveTo(lerp(CX, bx, q), lerp(vpY, by, q));
        lg.lineTo(lerp(CX, bx, s), lerp(vpY, by, s));
        lg.stroke();
      }
    }
    lg.restore();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = amount * 0.9;
    ctx.filter = "blur(22px)";
    ctx.drawImage(RAIL_LAYER, 0, 0);
    ctx.filter = "none";
    ctx.globalAlpha = amount;
    ctx.drawImage(RAIL_LAYER, 0, 0);
    ctx.restore();
  }

  /** Intensidad del pulso en los tramos con batería (decae en cada negra). */
  function pulse(t) {
    const inDrop = (t >= T(12) && t < T(20)) || (t >= T(26) && t < T(34));
    if (!inDrop) return 0;
    const ph = (barAt(t) * 4) % 1;
    return Math.exp(-ph * 6);
  }

  function drawBg(t) {
    ctx = bgx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const pu = pulse(t);
    const drift = t * 0.25;
    // malla de luz
    bloom(
      CX + Math.sin(drift) * 260,
      520 + Math.cos(drift * 0.7) * 140,
      900,
      C.teal,
      0.16 + pu * 0.08,
    );
    bloom(
      CX + Math.cos(drift * 0.8) * 300,
      1500 + Math.sin(drift) * 160,
      950,
      C.violet,
      0.18 + pu * 0.08,
    );
    bloom(CX, 1100, 600, C.cyan, 0.06 + pu * 0.06);
    // rieles: apertura y debajo de los drops
    if (t < T(4) + 0.5) {
      const amt = seg(t, T(1) - 0.05, T(1) + 0.1) * (1 - seg(t, T(3), T(4) + 0.4) * 0.75);
      rails(t, T(1), lerp(860, 760, seg(t, T(1), T(4))), amt);
    } else if (t >= T(12) && t < T(20)) {
      rails(
        t,
        T(12) - 0.6,
        1200,
        0.28 * seg(t, T(12), T(12) + 0.3) * (1 - seg(t, T(19, 3), T(20))),
        1.2,
      );
    } else if (t >= T(26) && t < T(34)) {
      rails(
        t,
        T(26) - 0.6,
        1200,
        0.28 * seg(t, T(26), T(26) + 0.3) * (1 - seg(t, T(33, 3), T(34))),
        1.2,
      );
    }
  }

  // ---------------------------------------------------------------- apertura (0–2 compases)
  function drawOpening(t) {
    if (t > T(2) + 0.5) return;
    const hit = T(0, 2);
    const fall = inCubic(seg(t, 0.1, hit));
    if (t < hit) {
      ctx.save();
      ctx.strokeStyle = rgba("#ffffff", 0.32);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CX, 0);
      ctx.lineTo(CX, lerp(0, 860, outCubic(seg(t, 0, hit))));
      ctx.stroke();
      ctx.restore();
      glowDot(CX, lerp(-30, 860, fall), 9, C.cyan, 1);
    } else {
      const k = outExpo(seg(t, hit, hit + 0.8));
      const close = inCubic(seg(t, T(1) - 0.3, T(1)));
      const d = lerp(0, 380, k) * (1 - close);
      const rx = lerp(30, 260, k) * (1 + close * 0.6);
      for (const [dir, color] of [
        [-1, C.violet],
        [1, C.teal],
      ]) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.translate(CX, 860 + dir * d);
        ctx.scale(1, 0.16);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.6);
        g.addColorStop(0, rgba("#ffffff", 0.8 * (1 - seg(t, T(1), T(1) + 0.4))));
        g.addColorStop(0.18, rgba(C.cyan, 0.6 * (1 - seg(t, T(1), T(1) + 0.4))));
        g.addColorStop(0.5, rgba(color, 0.4 * (1 - seg(t, T(1), T(1) + 0.4))));
        g.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ---------------------------------------------------------------- mano (gestos) y voz
  function hand(x, y, s, rot, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const fingers = [
      [-58, -40, -70, -170],
      [-22, -60, -26, -215],
      [14, -62, 18, -225],
      [48, -54, 60, -195],
    ];
    const path = new Path2D();
    path.moveTo(-80, 90);
    path.bezierCurveTo(-90, 20, -80, -20, -75, -40);
    for (const [bx, by, tx, ty] of fingers) {
      path.moveTo(bx, by);
      path.lineTo(tx, ty);
    }
    path.moveTo(-80, 0);
    path.bezierCurveTo(-120, -30, -150, -60, -168, -90);
    path.moveTo(75, -40);
    path.bezierCurveTo(85, 10, 80, 60, 60, 100);
    path.moveTo(-80, 90);
    path.quadraticCurveTo(-10, 130, 60, 100);
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba(C.teal, 0.45);
    ctx.lineWidth = 34;
    ctx.filter = "blur(14px)";
    ctx.stroke(path);
    ctx.filter = "none";
    ctx.strokeStyle = mix(C.teal, "#ffffff", 0.35);
    ctx.lineWidth = 10;
    ctx.stroke(path);
    ctx.restore();
  }
  function drawGestures(t) {
    const t0 = T(20);
    const t1 = T(22);
    if (t < t0 || t > t1) return;
    const a = seg(t, t0 + 0.3, t0 + 0.8) * (1 - seg(t, t1 - 0.3, t1));
    const sway = Math.sin((t - t0) * 2.4);
    const x = CX + sway * 220;
    const y = 1470 - Math.abs(Math.cos((t - t0) * 2.4)) * 40;
    hand(x, y, 0.95, sway * 0.25, a);
    // estela del puntero
    for (let i = 1; i <= 10; i++) {
      const tt = t - i * 0.03;
      const sx = CX + Math.sin((tt - t0) * 2.4) * 220;
      glowDot(sx, 1250, 6 - i * 0.4, C.cyan, a * (1 - i / 11), 4);
    }
  }
  function drawVoice(t) {
    const t0 = T(22);
    const t1 = T(23);
    if (t < t0 || t > t1) return;
    const a = seg(t, t0 + 0.2, t0 + 0.5) * (1 - seg(t, t1 - 0.2, t1));
    const y = 1560;
    // ondas del micrófono
    ctx.save();
    ctx.globalAlpha = a;
    for (let i = 0; i < 25; i++) {
      const x = CX - 300 + i * 25;
      const amp =
        (0.25 + 0.75 * Math.abs(Math.sin((t - t0) * 9 + i * 0.7) * Math.sin(i * 0.4 + 1))) * 70;
      const g = ctx.createLinearGradient(0, y - amp, 0, y + amp);
      g.addColorStop(0, C.teal);
      g.addColorStop(1, C.violet);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x - 6, y - amp, 12, amp * 2, 6);
      ctx.fill();
    }
    ctx.restore();
    textRuns(
      [{ s: "«Poné Duna»", weight: 500, size: 56, fill: C.ink }],
      CX,
      y + 150,
      seg(t, t0 + 0.35, t0 + 0.9),
      { alpha: a },
    );
  }

  // ---------------------------------------------------------------- destellos de corte
  function drawFlashes(t) {
    for (const [at, strength] of [
      [T(1), 0.16],
      [T(12), 0.85],
      [T(26), 0.85],
      [T(38), 0.4],
    ]) {
      const k = window01(t, at - 0.08, at, at, at + 0.35);
      if (k > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = rgba("#d9fff6", strength * k);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  }
  function window01(t, a, b, c, d) {
    return Math.min(seg(t, a, b), 1 - seg(t, c, d));
  }

  // ---------------------------------------------------------------- cierre: el logo sobre su grilla
  const LOGO = {
    flow: {
      stroke: 16,
      paths: [
        "M33 119 V47 A26 26 0 0 1 59 21",
        "M18 51 H55",
        "M85 21 V119",
        "M181 85 A34 34 0 1 0 113 85 A34 34 0 1 0 181 85",
        "M209 51 V93 A26 26 0 0 0 261 93 V51",
        "M261 93 A26 26 0 0 0 313 93 V51",
      ],
    },
    aura: {
      stroke: 22,
      paths: [
        "M427 85 A31 31 0 1 0 365 85 A31 31 0 1 0 427 85",
        "M427 54 V116",
        "M462 54 V84 C462 103 474 116 490 116 C506 116 518 103 518 84",
        "M518 54 V116",
        "M554 116 V54",
        "M554 84 C554 64 566 54 582 54 H588",
        "M681 85 A31 31 0 1 0 619 85 A31 31 0 1 0 681 85",
        "M681 54 V116",
      ],
    },
    play: "M391 75 L391 95 L408 85 Z",
    scale: 1.3,
  };
  LOGO.x = (W - 702 * LOGO.scale) / 2;
  LOGO.y = CY - 70 * LOGO.scale - 40;
  const strokeOrder = [
    ...LOGO.flow.paths.map((d) => ({ d, w: LOGO.flow.stroke, aura: false })),
    ...LOGO.aura.paths.map((d) => ({ d, w: LOGO.aura.stroke, aura: true })),
  ];
  const LOGO_LAYER = document.createElement("canvas");
  LOGO_LAYER.width = W;
  LOGO_LAYER.height = H;
  function buildLogo() {
    const svg = document.getElementById("geom");
    for (const s of strokeOrder) {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", s.d);
      svg.appendChild(p);
      s.el = p;
      s.len = p.getTotalLength();
      s.path = new Path2D(s.d);
    }
    const total = strokeOrder.reduce((a, s) => a + s.len, 0);
    let acc = 0;
    for (const s of strokeOrder) {
      s.a = acc / total;
      acc += s.len;
      s.b = acc / total;
    }
  }
  /** La canción vuelve en T(38): ahí el logo toma peso y color. La grilla y el lápiz, en la salida. */
  function drawLogo(t) {
    const hit = T(38);
    const t0 = T(36);
    if (t < t0 - 0.4) return;
    const s = LOGO.scale;
    const X = (v) => LOGO.x + v * s;
    const Y = (v) => LOGO.y + v * s;
    const gridIn = seg(t, t0, t0 + 0.5);
    const guidesOut = seg(t, hit + 0.5, hit + 1.2);
    const fadeAll = seg(t, DURATION - 1.2, DURATION - 0.1);
    // mientras el logo espera: se acerca despacio y la luz late con la canción
    const hold = seg(t, hit, DURATION);
    const beatGlow = t > hit ? Math.exp(-((barAt(t) * 4) % 1) * 5) : 0;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(1 + 0.04 * hold, 1 + 0.04 * hold);
    ctx.translate(-CX, -CY);
    // punto de luz donde convergen los dispositivos
    glowDot(
      CX,
      CY,
      8,
      C.cyan,
      seg(t, t0 - 0.4, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.45)),
      lerp(7, 16, gridIn),
    );
    ctx.save();
    ctx.globalAlpha = 0.24 * gridIn * (1 - guidesOut * 0.7) * (1 - fadeAll);
    ctx.fillStyle = "#ffffff";
    for (let y = 24; y < H; y += 40) {
      for (let x = 20; x < W; x += 40) {
        if (Math.hypot(x - CX, y - CY) > lerp(0, 1400, outCubic(gridIn))) continue;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    ctx.restore();
    const guideA = 0.5 * (1 - guidesOut) * (1 - fadeAll);
    ctx.save();
    ctx.strokeStyle = rgba(C.cyan, guideA);
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 8]);
    const hk = outCubic(seg(t, t0 + 0.15, t0 + 0.7));
    for (const gy of [21, 54, 85, 116]) {
      ctx.beginPath();
      ctx.moveTo(CX - (W / 2) * hk, Y(gy));
      ctx.lineTo(CX + (W / 2) * hk, Y(gy));
      ctx.stroke();
    }
    const vk = outCubic(seg(t, t0 + 0.3, t0 + 0.85));
    for (const gx of [33, 85, 147, 261, 396, 427, 490, 554, 650, 681]) {
      ctx.beginPath();
      ctx.moveTo(X(gx), CY - 420 * vk);
      ctx.lineTo(X(gx), CY + 420 * vk);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    [
      [147, 85, 34],
      [396, 85, 31],
      [650, 85, 31],
      [235, 93, 26],
      [287, 93, 26],
      [59, 47, 26],
      [490, 88, 28],
      [396, 85, 53],
      [147, 85, 62],
      [650, 85, 58],
    ].forEach(([cx, cy, r], i) => {
      const k = outCubic(seg(t, t0 + 0.3 + i * 0.04, t0 + 0.85 + i * 0.04));
      if (k <= 0) return;
      ctx.strokeStyle = rgba(i >= 7 ? C.violet : "#ffffff", guideA * 0.85);
      ctx.beginPath();
      ctx.arc(X(cx), Y(cy), r * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    });
    ctx.restore();

    const pen = inOutCubic(seg(t, t0 + 0.7, hit));
    const weight = outCubic(seg(t, hit, hit + 0.45));
    const main = ctx;
    const lctx = LOGO_LAYER.getContext("2d");
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, W, H);
    ctx = lctx;
    const aGrad = auraGradient(355, 692, 85);
    ctx.save();
    ctx.translate(LOGO.x, LOGO.y);
    ctx.scale(s, s);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 1 - fadeAll;
    let head = null;
    for (const st of strokeOrder) {
      const k = clamp((pen - st.a) / (st.b - st.a));
      if (k <= 0) continue;
      ctx.setLineDash([st.len * k, st.len + 1]);
      ctx.lineWidth = lerp(2.2 / s, st.w, weight);
      if (st.aura && weight > 0) {
        ctx.globalAlpha = (1 - fadeAll) * (1 - weight);
        ctx.strokeStyle = "#ffffff";
        ctx.stroke(st.path);
        ctx.globalAlpha = (1 - fadeAll) * weight;
        ctx.strokeStyle = aGrad;
        ctx.stroke(st.path);
        ctx.globalAlpha = 1 - fadeAll;
      } else {
        ctx.strokeStyle = st.aura ? "#ffffff" : C.ink;
        ctx.stroke(st.path);
      }
      if (k < 1) head = st.el.getPointAtLength(st.len * k);
    }
    ctx.setLineDash([]);
    const play = outBack(seg(t, hit + 0.15, hit + 0.5));
    if (play > 0) {
      ctx.save();
      ctx.translate(399, 85);
      ctx.scale(play, play);
      ctx.translate(-399, -85);
      ctx.fillStyle = aGrad;
      ctx.strokeStyle = aGrad;
      ctx.lineWidth = 5;
      ctx.fill(new Path2D(LOGO.play));
      ctx.stroke(new Path2D(LOGO.play));
      ctx.restore();
    }
    ctx.restore();
    const sweep = seg(t, hit + 0.9, hit + 1.5);
    if (sweep > 0 && sweep < 1) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      const sx = lerp(X(-60), X(760), inOutCubic(sweep));
      const g = ctx.createLinearGradient(sx - 90, 0, sx + 90, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(sx - 90, Y(0), 180, 140 * s);
      ctx.restore();
    }
    ctx = main;
    ctx.drawImage(LOGO_LAYER, 0, 0);
    if (head) glowDot(X(head.x), Y(head.y), 7, C.cyan, 1, 6);
    bloom(X(396), Y(85), 520, C.teal, (0.22 + 0.1 * beatGlow) * weight * (1 - fadeAll));
    ctx.restore();

    const tagY = Y(140) + 110;
    const w0 = measureRuns([{ s: "Streaming con ", weight: 400, size: 48 }]);
    const w1 = measureRuns([{ s: "aura", weight: 600, size: 48 }]);
    const tx0 = CX - (w0 + w1) / 2;
    textRuns(
      [
        { s: "Streaming con ", weight: 400, size: 48, fill: C.ink },
        { s: "aura", weight: 600, size: 48, fill: () => auraGradient(tx0 + w0, tx0 + w0 + w1) },
      ],
      CX,
      tagY,
      seg(t, hit + 0.55, hit + 1.15),
      { alpha: 1 - fadeAll, stagger: 0.03 },
    );
    textRuns(
      [{ s: "MOBILE · DESKTOP · TV", weight: 500, size: 28, fill: C.ink2, ls: 12 }],
      CX,
      tagY + 80,
      seg(t, hit + 0.85, hit + 1.35),
      { alpha: 1 - fadeAll, stagger: 0.02 },
    );
    textRuns(
      [
        {
          s: "Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.",
          weight: 400,
          size: 26,
          fill: rgba(C.ink2, 0.75),
          family: "Inter",
        },
      ],
      CX,
      H - 150,
      seg(t, hit + 0.7, hit + 1.1),
      { alpha: 1 - fadeAll, stagger: 0.004, blur: 4 },
    );
    textRuns(
      [
        {
          s: "Datos e imágenes de TMDB. Capturas reales de la app.",
          weight: 400,
          size: 22,
          fill: rgba(C.ink2, 0.6),
          family: "Inter",
        },
      ],
      CX,
      H - 110,
      seg(t, hit + 0.8, hit + 1.2),
      { alpha: 1 - fadeAll, stagger: 0.004, blur: 4 },
    );
  }

  // ---------------------------------------------------------------- cuadro
  const grain = [];
  for (let k = 0; k < 6; k++) {
    const c = document.createElement("canvas");
    c.width = 540;
    c.height = 960;
    const g = c.getContext("2d");
    const img = g.createImageData(540, 960);
    const rr = rng(1000 + k);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rr() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grain.push(c);
  }

  function renderFrame(t) {
    drawBg(t);
    // cámara: leve deriva y un golpe de escala en cada negra de los drops
    const pu = pulse(t);
    world.style.transform = `translateY(${FRAME.dy}px) rotateZ(${(Math.sin(t * 0.4) * 0.6).toFixed(3)}deg) scale(${(FRAME.s * (1 + pu * 0.012)).toFixed(4)})`;
    for (const d of DEVICES) updateDevice(d, t);

    ctx = fgx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.restore();
    // velo arriba para que los titulares lean sobre cualquier dispositivo
    const veil = ctx.createLinearGradient(0, 0, 0, 780);
    veil.addColorStop(0, "rgba(7,7,11,0.85)");
    veil.addColorStop(0.7, "rgba(7,7,11,0.35)");
    veil.addColorStop(1, "rgba(7,7,11,0)");
    ctx.fillStyle = veil;
    ctx.globalAlpha = seg(t, T(2), T(2) + 0.6) * (1 - seg(t, T(34) - 0.2, T(34)));
    ctx.fillRect(0, 0, W, 780);
    ctx.globalAlpha = 1;
    drawOpening(t);
    drawTitles(t);
    drawGestures(t);
    drawVoice(t);
    drawLogo(t);
    drawFlashes(t);
    // viñeta y grano
    ctx.save();
    const v = ctx.createRadialGradient(CX, CY, 520, CX, CY, 1300);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.04;
    ctx.globalCompositeOperation = "overlay";
    ctx.drawImage(grain[Math.floor(t * FPS) % grain.length], 0, 0, W, H);
    ctx.restore();
  }

  // ---------------------------------------------------------------- arranque
  for (const d of DEVICES) buildDevice(d);
  window.FILM = { W, H, FPS, DURATION };
  window.renderFrame = renderFrame;
  window.filmReady = (async () => {
    await Promise.all(
      [300, 400, 500, 600, 700]
        .map((w) => document.fonts.load(font(w, 40)))
        .concat(document.fonts.load(font(400, 24, "Inter"))),
    );
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) =>
        img.complete
          ? img.decode().catch(() => {})
          : new Promise((r) => (img.onload = img.onerror = r)),
      ),
    );
    buildLogo();
    return true;
  })();

  const q = new URLSearchParams(location.search);
  if (q.has("play") || q.has("t")) {
    document.body.classList.add("preview");
    window.filmReady.then(() => {
      if (q.has("t")) {
        renderFrame(parseFloat(q.get("t")));
        return;
      }
      const audio = new Audio("out/flow-aura-trailer.wav");
      let start = null;
      let paused = true;
      let at = 0;
      const loop = (now) => {
        if (!paused) {
          at = (now - start) / 1000;
          if (at > DURATION) {
            at = 0;
            start = now;
            audio.currentTime = 0;
          }
        }
        renderFrame(at);
        requestAnimationFrame(loop);
      };
      addEventListener("keydown", (e) => {
        if (e.code !== "Space") return;
        paused = !paused;
        if (!paused) {
          start = performance.now() - at * 1000;
          audio.currentTime = at;
          audio.play().catch(() => {});
        } else audio.pause();
      });
      requestAnimationFrame(loop);
    });
  }
})();
